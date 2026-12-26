package com.krikbuzz.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.config.KrikbuzzProperties;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Calls the Gemini {@code generateContent} endpoint. It stays inside a per-minute budget and stops calling for a while
 * after repeated errors, so a broken or slow provider costs next to nothing.
 */
@Component
class GeminiLlm implements Llm {

    private static final Logger log = LoggerFactory.getLogger(GeminiLlm.class);
    private static final Duration MINUTE = Duration.ofMinutes(1);
    private static final int ERRORS_BEFORE_PAUSE = 3;
    private static final Duration PAUSE_AFTER_ERRORS = Duration.ofSeconds(30);
    private static final Duration PAUSE_WHEN_REJECTED = Duration.ofMinutes(5);
    private static final int MAX_OUTPUT_TOKENS = 2048;
    private static final Set<String> SAFETY_STOPS = Set.of("SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST");

    private final KrikbuzzProperties.Ai settings;
    private final ObjectMapper json;
    private final Clock clock;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final Deque<Instant> recentCalls = new ArrayDeque<>();
    private int consecutiveErrors;
    private Instant pausedUntil = Instant.MIN;

    GeminiLlm(KrikbuzzProperties properties, ObjectMapper json, Clock clock) {
        this.settings = properties.ai();
        this.json = json;
        this.clock = clock;
        if (!isEnabled()) {
            log.info("GEMINI_API_KEY is not set. Commentary, answers and chat checks use built-in rules.");
        }
    }

    @Override
    public boolean isEnabled() {
        return !settings.apiKey().isBlank();
    }

    @Override
    public Reply ask(Prompt prompt) {
        if (!isEnabled()) {
            return new Reply.Unavailable("not configured");
        }
        if (!claimCall(prompt.priority())) {
            return new Reply.Unavailable("paused or over budget");
        }
        CompletableFuture<HttpResponse<String>> call = null;
        try {
            call = http.sendAsync(request(prompt), BodyHandlers.ofString());
            return read(call.get(prompt.timeout().toMillis(), TimeUnit.MILLISECONDS));
        } catch (TimeoutException e) {
            if (call != null) {
                call.cancel(true);
            }
            return failed("no reply within " + prompt.timeout().toMillis() + " ms", PAUSE_AFTER_ERRORS);
        } catch (ExecutionException e) {
            return failed(String.valueOf(e.getCause()), PAUSE_AFTER_ERRORS);
        } catch (IOException e) {
            return failed("unreadable reply: " + e.getMessage(), PAUSE_AFTER_ERRORS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new Reply.Unavailable("interrupted");
        }
    }

    private HttpRequest request(Prompt prompt) throws IOException {
        Map<String, Object> generation = new LinkedHashMap<>();
        generation.put("maxOutputTokens", MAX_OUTPUT_TOKENS);
        if (prompt.jsonSchema() != null) {
            generation.put("responseMimeType", "application/json");
            generation.put("responseJsonSchema", prompt.jsonSchema());
        }
        Map<String, Object> body = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", prompt.instructions()))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", prompt.input())))),
                "generationConfig", generation);
        return HttpRequest.newBuilder(URI.create(
                        "%s/v1beta/models/%s:generateContent".formatted(settings.baseUrl(), settings.model())))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", settings.apiKey())
                .timeout(prompt.timeout())
                .POST(BodyPublishers.ofString(json.writeValueAsString(body)))
                .build();
    }

    private Reply read(HttpResponse<String> response) throws IOException {
        int status = response.statusCode();
        if (status == 429) {
            return failed("HTTP 429: the provider's rate limit was reached", MINUTE, true);
        }
        if (status == 400 || status == 401 || status == 403 || status == 404) {
            return failed("HTTP %d: check GEMINI_API_KEY and GEMINI_MODEL".formatted(status), PAUSE_WHEN_REJECTED,
                    true);
        }
        if (status != 200) {
            return failed("HTTP " + status, PAUSE_AFTER_ERRORS);
        }
        JsonNode body = json.readTree(response.body());
        String blocked = body.at("/promptFeedback/blockReason").asText("");
        JsonNode candidate = body.at("/candidates/0");
        String finish = candidate.path("finishReason").asText("");
        if (!blocked.isEmpty() || SAFETY_STOPS.contains(finish)) {
            succeeded();
            return new Reply.Refused(blocked.isEmpty() ? finish : blocked);
        }
        StringBuilder text = new StringBuilder();
        for (JsonNode part : candidate.at("/content/parts")) {
            if (!part.path("thought").asBoolean(false)) {
                text.append(part.path("text").asText(""));
            }
        }
        // Anything but STOP, such as MAX_TOKENS, means the text may be cut off.
        if (!"STOP".equals(finish) || text.toString().isBlank()) {
            return failed("incomplete reply, finish reason '" + finish + "'", PAUSE_AFTER_ERRORS);
        }
        succeeded();
        return new Reply.Text(text.toString().strip());
    }

    private synchronized boolean claimCall(Priority priority) {
        Instant now = clock.instant();
        if (now.isBefore(pausedUntil)) {
            return false;
        }
        while (!recentCalls.isEmpty() && recentCalls.getFirst().isBefore(now.minus(MINUTE))) {
            recentCalls.removeFirst();
        }
        int budget = settings.requestsPerMinute();
        int allowed = priority == Priority.URGENT ? budget : Math.max(1, budget * 3 / 5);
        if (recentCalls.size() >= allowed) {
            return false;
        }
        recentCalls.addLast(now);
        return true;
    }

    private synchronized void succeeded() {
        consecutiveErrors = 0;
    }

    private Reply failed(String reason, Duration pause) {
        return failed(reason, pause, false);
    }

    private synchronized Reply failed(String reason, Duration pause, boolean pauseNow) {
        consecutiveErrors++;
        if (pauseNow || consecutiveErrors >= ERRORS_BEFORE_PAUSE) {
            pausedUntil = clock.instant().plus(pause);
            consecutiveErrors = 0;
            log.warn("Gemini is unavailable ({}). Using built-in text for {} seconds.", reason, pause.toSeconds());
        } else {
            log.info("A Gemini call failed: {}", reason);
        }
        return new Reply.Unavailable(reason);
    }
}