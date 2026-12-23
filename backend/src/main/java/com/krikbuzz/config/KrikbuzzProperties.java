package com.krikbuzz.config;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/** Everything that can be tuned without a code change. See application.yml for the environment variables. */
@Validated
@ConfigurationProperties("krikbuzz")
public record KrikbuzzProperties(
        @DefaultValue Simulator simulator,
        @DefaultValue Realtime realtime,
        @DefaultValue Security security,
        @DefaultValue Chat chat,
        @DefaultValue Ai ai,
        @DefaultValue Retention retention) {

    /**
     * @param interval     pause between two balls
     * @param openingDelay pause before the first ball of a game, so fans can predict the first over
     * @param lease        how long a server stays in charge of a match after its last sign of life
     */
    public record Simulator(
            @DefaultValue("true") boolean enabled,
            @DefaultValue("demo") @NotEmpty List<String> matches,
            @DefaultValue("2s") @NotNull Duration interval,
            @DefaultValue("12s") @NotNull Duration inningsBreak,
            @DefaultValue("15s") @NotNull Duration matchBreak,
            @DefaultValue("8s") @NotNull Duration openingDelay,
            @DefaultValue("10s") @NotNull Duration lease) {
    }

    /**
     * @param redis          share events between servers through Redis; false keeps them inside this process
     * @param allowedOrigins origins allowed to open a WebSocket or call the API from a browser. "*" is safe here,
     *                       because sessions use bearer tokens and never cookies
     * @param catchUp        how often to look for stored balls that never arrived over Redis
     * @param replayLimit    most balls one WebSocket client can have replayed
     */
    public record Realtime(
            @DefaultValue("true") boolean redis,
            @DefaultValue("*") @NotEmpty List<String> allowedOrigins,
            @DefaultValue("3s") @NotNull Duration catchUp,
            @DefaultValue("5000") @Min(1) int replayLimit) {
    }

    /**
     * @param jwtSecret      at least 32 bytes, and the same on every server; blank generates one at startup
     * @param adminPassword  blank generates one at startup and writes it to the log
     * @param frameAncestors sites that may show this one in a frame, in Content-Security-Policy syntax
     */
    public record Security(
            @DefaultValue("") String jwtSecret,
            @DefaultValue("24h") @NotNull Duration tokenLifetime,
            @DefaultValue("admin@krikbuzz.live") String adminEmail,
            @DefaultValue("") String adminPassword,
            @DefaultValue("10") @Min(1) int loginAttemptsPerMinute,
            @DefaultValue("'self'") String frameAncestors,
            /**
             * Hand the verification codes and links straight to the browser, because this deployment has no mail or
             * SMS gateway. Turn it off the moment a real one is wired in.
             */
            @DefaultValue("true") boolean demoVerification) {
    }

    public record Chat(
            @DefaultValue("5") @Min(1) int messages,
            @DefaultValue("10s") @NotNull Duration window) {
    }

    /**
     * @param apiKey            blank turns the LLM off; every feature then falls back to built-in text
     * @param timeout           limit for commentary, summaries and answers
     * @param moderationTimeout limit for the chat check, which a fan is waiting for
     * @param requestsPerMinute shared by all AI features on one server
     */
    public record Ai(
            @DefaultValue("") String apiKey,
            @DefaultValue("gemini-3.5-flash-lite") String model,
            @DefaultValue("https://generativelanguage.googleapis.com") String baseUrl,
            @DefaultValue("8s") @NotNull Duration timeout,
            @DefaultValue("2s") @NotNull Duration moderationTimeout,
            @DefaultValue("15") @Min(1) int requestsPerMinute,
            @DefaultValue("8") @Min(1) int questionsPerMinute) {
    }

    /** The demo never ends, so balls, commentary and chat are deleted after this long. */
    public record Retention(@DefaultValue("7d") @NotNull Duration history) {
    }
}
