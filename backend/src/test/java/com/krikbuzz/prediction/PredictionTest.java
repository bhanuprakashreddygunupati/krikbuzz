package com.krikbuzz.prediction;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.IntegrationTest;
import com.krikbuzz.simulator.Outcome;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.ResponseEntity;

class PredictionTest extends IntegrationTest {

    private ResponseEntity<JsonNode> predict(String token, int over, String bucket) {
        return post(matchPath + "/predictions", token, Map.of("over", over, "bucket", bucket));
    }

    private JsonNode mine(String token) {
        return get(matchPath + "/predictions/me", token).getBody().get("predictions");
    }

    private void awaitSettled(String token) {
        await().atMost(Duration.ofSeconds(5)).until(() -> !mine(token).get(0).get("status").asText().equals("PENDING"));
    }

    private static void assertRejected(ResponseEntity<JsonNode> response, int status, String code) {
        assertThat(response.getStatusCode().value()).isEqualTo(status);
        assertThat(response.getBody().get("error").asText()).isEqualTo(code);
    }

    @Test
    @DisplayName("a second prediction for the same over is rejected")
    void duplicateIsRejected() {
        String fan = signUp();
        assertThat(predict(fan, 0, "6-10").getStatusCode().value()).isEqualTo(201);

        assertRejected(predict(fan, 0, "11+"), 409, "ALREADY_PREDICTED");

        assertThat(mine(fan)).singleElement()
                .satisfies(only -> assertThat(only.get("bucket").asText()).isEqualTo("6-10"));
        assertThat(predict(signUp(), 0, "11+").getStatusCode().value()).as("another fan is free to").isEqualTo(201);
        assertThat(predict(fan, 1, "0-5").getStatusCode().value()).as("and so is another over").isEqualTo(201);
    }

    @Test
    @DisplayName("ten identical requests at the same moment store one prediction")
    void simultaneousDuplicates() throws Exception {
        String fan = signUp();
        ExecutorService pool = Executors.newFixedThreadPool(10);
        try {
            Callable<Integer> request = () -> predict(fan, 0, "0-5").getStatusCode().value();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> status : pool.invokeAll(IntStream.range(0, 10).mapToObj(i -> request).toList())) {
                statuses.add(status.get());
            }
            assertThat(statuses).containsOnlyOnce(201);
            assertThat(statuses.stream().filter(status -> status == 409)).hasSize(9);
        } finally {
            pool.shutdownNow();
        }
        assertThat(mine(fan)).hasSize(1);
    }

    @ParameterizedTest(name = "even when the first delivery is a {0}")
    @CsvSource({"DOT", "WIDE"})
    @DisplayName("a prediction is rejected after the over has started")
    void lateIsRejected(Outcome firstBall) {
        String fan = signUp();
        bowl(firstBall);

        assertRejected(predict(fan, 0, "6-10"), 409, "OVER_STARTED");
        assertThat(predict(fan, 1, "6-10").getStatusCode().value()).as("the next over is open").isEqualTo(201);
    }

    @Test
    @DisplayName("no prediction slips in while the first ball is being bowled")
    void raceWithTheFirstBall() throws Exception {
        List<String> fans = IntStream.range(0, 12).mapToObj(i -> signUp()).toList();
        ExecutorService pool = Executors.newFixedThreadPool(6);
        try {
            List<Future<ResponseEntity<JsonNode>>> attempts = new ArrayList<>();
            for (int i = 0; i < fans.size(); i++) {
                String fan = fans.get(i);
                attempts.add(pool.submit(() -> predict(fan, 0, "6-10")));
                if (i == 5) {
                    pool.submit(() -> bowl(Outcome.ONE));
                }
            }
            for (int i = 0; i < fans.size(); i++) {
                boolean accepted = attempts.get(i).get().getStatusCode().value() == 201;
                assertThat(mine(fans.get(i))).as("what the fan was told is what is stored").hasSize(accepted ? 1 : 0);
            }
        } finally {
            pool.shutdownNow();
        }
        assertRejected(predict(signUp(), 0, "6-10"), 409, "OVER_STARTED");
    }

    @Test
    void impossibleRequestsAreExplained() {
        String fan = signUp();
        assertRejected(predict(fan, 20, "6-10"), 400, "NO_SUCH_OVER");
        assertRejected(predict(fan, -1, "6-10"), 400, "VALIDATION_FAILED");
        assertRejected(predict(fan, 0, "7-9"), 400, "MALFORMED_REQUEST");
        assertRejected(post(matchPath + "/predictions", fan, Map.of()), 400, "VALIDATION_FAILED");
        assertRejected(post("/api/matches/unknown/predictions", fan, Map.of("over", 0, "bucket", "0-5")), 404,
                "MATCH_NOT_FOUND");
        assertRejected(predict(null, 0, "6-10"), 401, "SIGN_IN_REQUIRED");
    }

    @Test
    @DisplayName("points follow the distance between the prediction and the result, and lead the leaderboard")
    void pointsAndLeaderboard() {
        String exact = signUp();
        String close = signUp();
        String wrong = signUp();
        predict(wrong, 0, "0-5");
        predict(close, 0, "6-10");
        predict(exact, 0, "11+");

        bowl(Outcome.FOUR, 3);
        bowl(Outcome.DOT, 3);
        List.of(exact, close, wrong).forEach(this::awaitSettled);

        assertThat(mine(exact).get(0).get("points").asInt()).isEqualTo(10);
        assertThat(mine(exact).get(0).get("runs").asInt()).isEqualTo(12);
        assertThat(mine(close).get(0).get("points").asInt()).isEqualTo(3);
        assertThat(mine(wrong).get(0).get("points").asInt()).isZero();

        JsonNode board = get(matchPath + "/leaderboard", wrong).getBody();
        assertThat(board.get("leaderboard")).extracting(row -> row.get("points").asInt()).containsExactly(10, 3, 0);
        assertThat(board.get("leaderboard")).extracting(row -> row.get("rank").asInt()).containsExactly(1, 2, 3);
        assertThat(board.get("me").get("rank").asInt()).isEqualTo(3);
        assertThat(get(matchPath + "/leaderboard", null).getBody().get("me").isNull()).isTrue();
    }

    @Test
    @DisplayName("a fan outside the top 100 still sees the right rank")
    void rankBelowTheListedRows() {
        List<Prediction> many = new ArrayList<>();
        for (int i = 0; i < 120; i++) {
            many.add(new Prediction(null, matchId, 1, "fan-%03d".formatted(i), "Fan " + i, 1, 0, Bucket.HIGH,
                    Prediction.Status.SETTLED, 10, 12, Instant.now()));
        }
        mongo.insertAll(many);
        String last = signUp();
        predict(last, 1, "0-5");

        JsonNode board = get(matchPath + "/leaderboard", last).getBody();

        assertThat(board.get("leaderboard")).hasSize(100);
        assertThat(board.get("me").get("rank").asInt()).isEqualTo(121);
        assertThat(board.get("me").get("predictions").asInt()).isEqualTo(1);
    }

    @Test
    @DisplayName("an over that is never bowled is void, not wrong")
    void unbowledOverIsVoid() {
        String fan = signUp();
        predict(fan, 19, "11+");

        bowl(Outcome.WICKET, 10);

        await().atMost(Duration.ofSeconds(5)).untilAsserted(() ->
                assertThat(mine(fan).get(0).get("status").asText()).isEqualTo("VOID"));
        assertThat(get(matchPath + "/leaderboard", null).getBody().get("leaderboard")).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({"0, 10, 3, 0", "5, 10, 3, 0", "6, 3, 10, 3", "10, 3, 10, 3", "11, 0, 3, 10", "36, 0, 3, 10"})
    void rangesMeetWithoutGaps(int runs, int low, int medium, int high) {
        assertThat(Bucket.LOW.pointsFor(runs)).isEqualTo(low);
        assertThat(Bucket.MEDIUM.pointsFor(runs)).isEqualTo(medium);
        assertThat(Bucket.HIGH.pointsFor(runs)).isEqualTo(high);
    }
}
