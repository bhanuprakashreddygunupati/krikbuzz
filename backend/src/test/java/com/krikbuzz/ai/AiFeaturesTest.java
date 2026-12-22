package com.krikbuzz.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.IntegrationTest;
import com.krikbuzz.ai.StubProvider.Response;
import com.krikbuzz.simulator.Outcome;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = {"krikbuzz.ai.api-key=test-key", "krikbuzz.ai.requests-per-minute=1000"})
class AiFeaturesTest extends IntegrationTest {

    private static final StubProvider PROVIDER = new StubProvider(request -> Response.text("{\"allow\": true}"));

    @DynamicPropertySource
    static void provider(DynamicPropertyRegistry registry) {
        registry.add("krikbuzz.ai.base-url", PROVIDER::url);
    }

    @AfterAll
    static void stopProvider() {
        PROVIDER.close();
    }

    private JsonNode firstLine() {
        await().atMost(Duration.ofSeconds(5)).until(() ->
                !get(matchPath + "/commentary", null).getBody().get("commentary").isEmpty());
        return get(matchPath + "/commentary", null).getBody().get("commentary").get(0);
    }

    private JsonNode ask(String question) {
        return post(matchPath + "/ask", signUp(), Map.of("question", question)).getBody();
    }

    @Test
    void commentaryUsesTheModelsWords() {
        PROVIDER.answerWith(request -> Response.text("Crunched through the covers for four!"));

        long seq = bowl(Outcome.FOUR).seq();

        JsonNode line = firstLine();
        assertThat(line.get("ballSeq").asLong()).isEqualTo(seq);
        assertThat(line.get("text").asText()).isEqualTo("Crunched through the covers for four!");
        assertThat(line.get("status").asText()).isEqualTo("AI");
        assertThat(StubProvider.input(PROVIDER.requests().getLast())).contains("FOUR", "4/0");
    }

    @Test
    @DisplayName("invented figures are thrown away")
    void commentaryWithInventedFiguresIsReplaced() {
        PROVIDER.answerWith(request -> Response.text("Four more, and that is his 99th run of the day!"));

        bowl(Outcome.FOUR);

        JsonNode line = firstLine();
        assertThat(line.get("status").asText()).isEqualTo("FALLBACK");
        assertThat(line.get("text").asText()).doesNotContain("99");
    }

    @Test
    void answersComeFromTheModelOnlyWhenTheScorecardBacksThem() {
        bowl(Outcome.SIX, 2);
        PROVIDER.answerWith(request -> Response.text("They have raced to 12/0."));
        JsonNode good = ask("What's the score?");
        assertThat(good.get("source").asText()).isEqualTo("AI");
        assertThat(good.get("answer").asText()).isEqualTo("They have raced to 12/0.");
        assertThat(good.get("facts")).isNotEmpty();

        PROVIDER.answerWith(request -> Response.text("They have raced to 13/0."));
        JsonNode wrong = ask("What's the score?");
        assertThat(wrong.get("source").asText()).isEqualTo("SCORECARD");
        assertThat(wrong.get("answer").asText()).contains("12/0").doesNotContain("13");

        PROVIDER.answerWith(request -> Response.text("NO_DATA"));
        JsonNode unknown = ask("What's the score in the other game?");
        assertThat(unknown.get("source").asText()).isEqualTo("SCORECARD");
        assertThat(unknown.get("answer").asText()).startsWith("I cannot answer that from the match data.");
    }

    @Test
    void missingDataIsNeverSentToTheModel() {
        bowl(Outcome.ONE);
        int before = PROVIDER.requests().size();
        PROVIDER.answerWith(request -> Response.text("Tendulkar has 100."));

        JsonNode answer = ask("How many runs did Tendulkar score?");

        assertThat(answer.get("answer").asText())
                .isEqualTo("I cannot answer that because nobody called Tendulkar is playing in this match.");
        assertThat(PROVIDER.requests().stream().skip(before)
                .filter(request -> StubProvider.input(request).contains("Tendulkar"))).isEmpty();
    }

    @Test
    void moderationCatchesWhatTheWordListCannot() {
        PROVIDER.answerWith(request -> Response.text("{\"allow\": false}"));
        assertThat(post(matchPath + "/chat", signUp(), Map.of("text", "go back to where you came from"))
                .getStatusCode().value()).isEqualTo(422);
        PROVIDER.answerWith(request -> Response.blocked("SAFETY"));
        assertThat(post(matchPath + "/chat", signUp(), Map.of("text", "something unspeakable"))
                .getStatusCode().value()).isEqualTo(422);
        PROVIDER.answerWith(request -> Response.text("{\"allow\": true}"));
        assertThat(post(matchPath + "/chat", signUp(), Map.of("text", "what a catch")).getStatusCode().value())
                .isEqualTo(201);
    }
}
