package com.krikbuzz.ai;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.MutableClock;
import com.krikbuzz.TestSettings;
import com.krikbuzz.ai.Llm.Priority;
import com.krikbuzz.ai.Llm.Prompt;
import com.krikbuzz.ai.Llm.Reply;
import com.krikbuzz.ai.StubProvider.Response;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

class GeminiLlmTest {

    private static final Prompt PROMPT = Prompt.text("Be brief.", "Who won?", Duration.ofSeconds(2), Priority.URGENT);

    private final MutableClock clock = new MutableClock();
    private final StubProvider provider = new StubProvider(request -> Response.text("  India won.  "));
    private final Llm llm = llm("secret-key", 100);

    private Llm llm(String apiKey, int requestsPerMinute) {
        return new GeminiLlm(TestSettings.with(Map.of(
                "krikbuzz.ai.api-key", apiKey,
                "krikbuzz.ai.model", "some-model",
                "krikbuzz.ai.base-url", provider.url(),
                "krikbuzz.ai.requests-per-minute", Integer.toString(requestsPerMinute))), new ObjectMapper(), clock);
    }

    @AfterEach
    void stop() {
        provider.close();
    }

    @Test
    void sendsThePromptAndReadsTheReply() {
        assertThat(llm.ask(PROMPT)).isEqualTo(new Reply.Text("India won."));

        JsonNode request = provider.requests().getFirst();
        assertThat(request.at("/systemInstruction/parts/0/text").asText()).isEqualTo("Be brief.");
        assertThat(request.at("/contents/0/parts/0/text").asText()).isEqualTo("Who won?");
        assertThat(request.at("/generationConfig").has("responseJsonSchema")).isFalse();
        assertThat(provider.lastExchange().getRequestURI().toString())
                .as("the key travels in a header, never in the address").isEqualTo(
                        "/v1beta/models/some-model:generateContent");
        assertThat(provider.lastExchange().getRequestHeaders().getFirst("x-goog-api-key")).isEqualTo("secret-key");
    }

    @Test
    void asksForJsonWhenGivenASchema() {
        llm.ask(new Prompt("Judge.", "text", Duration.ofSeconds(2), Priority.URGENT, Map.of("type", "object")));

        JsonNode config = provider.requests().getFirst().get("generationConfig");
        assertThat(config.get("responseMimeType").asText()).isEqualTo("application/json");
        assertThat(config.at("/responseJsonSchema/type").asText()).isEqualTo("object");
    }

    @Test
    void refusalsAreNotOutages() {
        provider.answerWith(request -> Response.blocked("PROHIBITED_CONTENT"));
        assertThat(llm.ask(PROMPT)).isEqualTo(new Reply.Refused("PROHIBITED_CONTENT"));
        provider.answerWith(request -> Response.candidate("", "SAFETY"));
        assertThat(llm.ask(PROMPT)).isEqualTo(new Reply.Refused("SAFETY"));
    }

    @Test
    void cutOffAndUnreadableRepliesAreNotUsed() {
        provider.answerWith(request -> Response.candidate("India won by", "MAX_TOKENS"));
        assertThat(llm.ask(PROMPT)).isInstanceOf(Reply.Unavailable.class);
        provider.answerWith(request -> new Response(200, "<html>"));
        assertThat(llm.ask(PROMPT)).isInstanceOf(Reply.Unavailable.class);
    }

    @Test
    void slowProviderCostsNoMoreThanTheTimeout() {
        provider.answerWith(request -> sleep(5_000));
        long started = System.nanoTime();

        Reply reply = llm.ask(Prompt.text("", "", Duration.ofMillis(200), Priority.URGENT));

        assertThat(reply).isInstanceOf(Reply.Unavailable.class);
        assertThat(Duration.ofNanos(System.nanoTime() - started)).isLessThan(Duration.ofSeconds(1));
    }

    private static Response sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return Response.text("too late");
    }

    @Test
    void stopsCallingAfterRepeatedErrorsAndTriesAgainLater() {
        provider.answerWith(request -> new Response(500, "{}"));
        for (int i = 0; i < 10; i++) {
            assertThat(llm.ask(PROMPT)).isInstanceOf(Reply.Unavailable.class);
        }
        assertThat(provider.requests()).as("calls that reached the provider").hasSize(3);

        provider.answerWith(request -> Response.text("Back again."));
        assertThat(llm.ask(PROMPT)).isInstanceOf(Reply.Unavailable.class);
        clock.advance(Duration.ofSeconds(31));
        assertThat(llm.ask(PROMPT)).isEqualTo(new Reply.Text("Back again."));
    }

    @Test
    void pausesAtOnceWhenTheProviderSaysTooMany() {
        provider.answerWith(request -> new Response(429, "{}"));
        llm.ask(PROMPT);
        llm.ask(PROMPT);
        assertThat(provider.requests()).hasSize(1);
    }

    @Test
    void staysInsideTheBudgetAndKeepsAShareForFans() {
        Llm frugal = llm("secret-key", 5);
        Prompt background = Prompt.text("", "x", Duration.ofSeconds(2), Priority.BACKGROUND);
        for (int i = 0; i < 5; i++) {
            frugal.ask(background);
        }
        assertThat(provider.requests()).as("background work gets three of the five calls").hasSize(3);

        for (int i = 0; i < 5; i++) {
            frugal.ask(PROMPT);
        }
        assertThat(provider.requests()).as("fans get the rest").hasSize(5);

        clock.advance(Duration.ofSeconds(61));
        assertThat(frugal.ask(background)).isInstanceOf(Reply.Text.class);
    }

    @Test
    void withoutAKeyNothingIsSent() {
        Llm off = llm("", 5);
        assertThat(off.isEnabled()).isFalse();
        assertThat(off.ask(PROMPT)).isInstanceOf(Reply.Unavailable.class);
        assertThat(provider.requests()).isEmpty();
    }
}
