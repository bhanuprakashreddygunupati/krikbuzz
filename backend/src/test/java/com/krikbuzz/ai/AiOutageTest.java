package com.krikbuzz.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.IntegrationTest;
import com.krikbuzz.PlainClient;
import com.krikbuzz.ai.StubProvider.Response;
import com.krikbuzz.simulator.Outcome;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;

/** The provider accepts every request and never answers, which is the worst way for it to fail. */
@TestPropertySource(properties = {
    "krikbuzz.ai.api-key=test-key", "krikbuzz.ai.timeout=1s", "krikbuzz.ai.moderation-timeout=300ms"})
class AiOutageTest extends IntegrationTest {

    private static final Duration ONE_SECOND = Duration.ofSeconds(1);
    private static final StubProvider PROVIDER = new StubProvider(request -> hang());

    @DynamicPropertySource
    static void provider(DynamicPropertyRegistry registry) {
        registry.add("krikbuzz.ai.base-url", PROVIDER::url);
    }

    @AfterAll
    static void stopProvider() {
        PROVIDER.close();
    }

    @BeforeEach
    void forgetRequests() {
        PROVIDER.requests().clear();
    }

    private static Response hang() {
        try {
            Thread.sleep(60_000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return Response.text("never sent in time");
    }

    @Test
    @DisplayName("live scoring continues when the AI provider is unavailable")
    void ballsKeepComing() {
        try (PlainClient fan = PlainClient.connect(port, matchId, 0)) {
            for (int i = 1; i <= 30; i++) {
                long started = System.nanoTime();
                long seq = bowl(Outcome.RANDOM).seq();
                await().atMost(Duration.ofSeconds(5)).pollInterval(Duration.ofMillis(5))
                        .until(() -> fan.seqs().contains(seq));
                assertThat(Duration.ofNanos(fan.receivedAt(seq) - started)).as("ball %d", seq).isLessThan(ONE_SECOND);
            }
            assertThat(fan.seqs()).isEqualTo(range(1, 30));
        }

        await().atMost(Duration.ofSeconds(15)).untilAsserted(() -> {
            JsonNode lines = get(matchPath + "/commentary", null).getBody().get("commentary");
            assertThat(lines).as("every ball still gets a sentence").hasSize(30)
                    .allSatisfy(line -> assertThat(line.get("status").asText()).isEqualTo("FALLBACK"));
        });
        assertThat(get(matchPath, null).getBody().get("lastSeq").asLong()).isEqualTo(30);
    }

    @Test
    void chatAndAnswersFallBackToBuiltInRules() {
        String fan = signUp();
        bowl(Outcome.FOUR);

        assertThat(post(matchPath + "/chat", fan, Map.of("text", "What a start")).getStatusCode().value()).isEqualTo(201);
        assertThat(post(matchPath + "/chat", fan, Map.of("text", "you idiot")).getStatusCode().value()).isEqualTo(422);
        ResponseEntity<JsonNode> answer = post(matchPath + "/ask", fan, Map.of("question", "What is the score?"));
        assertThat(answer.getStatusCode().value()).isEqualTo(200);
        assertThat(answer.getBody().get("source").asText()).isEqualTo("SCORECARD");
        assertThat(answer.getBody().get("answer").asText()).contains("4/0");
    }
}
