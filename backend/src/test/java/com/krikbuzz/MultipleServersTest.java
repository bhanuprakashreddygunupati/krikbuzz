package com.krikbuzz;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.ball.BallReplay;
import com.krikbuzz.match.MatchLifecycle;
import com.krikbuzz.simulator.Outcome;
import com.krikbuzz.simulator.SimulationService;
import com.krikbuzz.simulator.SimulatorLease;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.LongStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;

/** Starts several copies of the application on one database, the way they run behind a load balancer. */
class MultipleServersTest {

    private static final Duration ONE_SECOND = Duration.ofSeconds(1);

    private final String databaseUri = TestDatabase.freshUri();
    private final String matchId = "match-" + UUID.randomUUID();
    private final List<Server> servers = new ArrayList<>();

    private final class Server {

        private final ConfigurableApplicationContext context;
        private final int port;
        private final TestRestTemplate http;

        private Server(String... settings) {
            List<String> arguments = new ArrayList<>(List.of("--server.port=0", "--spring.data.mongodb.uri=" + databaseUri,
                    "--krikbuzz.simulator.enabled=false", "--krikbuzz.simulator.matches=" + matchId,
                    "--krikbuzz.security.jwt-secret=the-same-secret-on-every-server-1234",
                    "--krikbuzz.security.admin-password=admin-password"));
            arguments.addAll(List.of(settings));
            context = new SpringApplicationBuilder(KrikbuzzApplication.class).run(arguments.toArray(String[]::new));
            port = Integer.parseInt(context.getEnvironment().getProperty("local.server.port"));
            http = new TestRestTemplate(new RestTemplateBuilder()
                    .rootUri("http://localhost:" + port));
            servers.add(this);
        }

        private <T> T get(Class<T> type) {
            return context.getBean(type);
        }

        private void bowl(int count) {
            get(SimulationService.class).bowl(matchId, Outcome.RANDOM, count);
        }

        private ResponseEntity<JsonNode> post(String path, String token, Object body) {
            HttpHeaders headers = new HttpHeaders();
            if (token != null) {
                headers.setBearerAuth(token);
            }
            return http.exchange(path, HttpMethod.POST, new HttpEntity<>(body, headers), JsonNode.class);
        }

        private String signUp() {
            String email = UUID.randomUUID() + "@test.local";
            JsonNode created = post("/api/auth/signup", null, Map.of("name", "Asha", "email", email,
                    "password", "correct horse", "dialCode", "+91", "mobile", "9876543210", "country", "IN")).getBody();
            JsonNode delivery = created.get("delivery");
            return post("/api/auth/verify", null, Map.of("email", email,
                    "emailCode", delivery.get("emailCode").asText(),
                    "mobileCode", delivery.get("mobileCode").asText())).getBody().get("token").asText();
        }
    }

    @AfterEach
    void stopServers() {
        servers.forEach(server -> server.context.close());
    }

    private static List<Long> range(int last) {
        return LongStream.rangeClosed(1, last).boxed().toList();
    }

    @Test
    @DisplayName("without Redis, fans on another server still get every ball in order")
    void catchUpFromTheDatabase() {
        String[] alone = {"--krikbuzz.realtime.redis=false", "--krikbuzz.realtime.catch-up=200ms"};
        Server first = new Server(alone);
        Server second = new Server(alone);
        try (PlainClient fan = PlainClient.connect(second.port, matchId, 0)) {
            first.bowl(20);
            await().atMost(Duration.ofSeconds(5)).until(() -> fan.balls().size() >= 20);
            assertThat(fan.seqs()).isEqualTo(range(20));
        }
    }

    @Test
    @DisplayName("servers that bowl at the same time never reuse or skip a number")
    void concurrentBowling() throws Exception {
        String[] alone = {"--krikbuzz.realtime.redis=false", "--krikbuzz.realtime.catch-up=200ms"};
        Server first = new Server(alone);
        Server second = new Server(alone);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try (PlainClient fanOfFirst = PlainClient.connect(first.port, matchId, 0);
                PlainClient fanOfSecond = PlainClient.connect(second.port, matchId, 0)) {
            Future<?> one = pool.submit(() -> first.bowl(30));
            Future<?> two = pool.submit(() -> second.bowl(30));
            one.get();
            two.get();
            await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> {
                assertThat(fanOfFirst.seqs()).isEqualTo(range(60));
                assertThat(fanOfSecond.seqs()).isEqualTo(range(60));
            });
        } finally {
            pool.shutdownNow();
        }
        assertThat(first.get(BallReplay.class).latestSeq(matchId)).isEqualTo(60);
    }

    @Test
    @DisplayName("only one server simulates, and another takes over when it stops")
    void simulatorFailover() {
        String[] simulating = {"--krikbuzz.realtime.redis=false", "--krikbuzz.simulator.lease=2s"};
        Server first = new Server(simulating);
        Server second = new Server(simulating);
        SimulatorLease ofFirst = first.get(SimulatorLease.class);
        SimulatorLease ofSecond = second.get(SimulatorLease.class);

        assertThat(ofFirst.hold(matchId)).isTrue();
        assertThat(ofSecond.hold(matchId)).as("the first one is in charge").isFalse();

        first.context.close();
        assertThat(ofSecond.hold(matchId)).as("a clean shutdown hands over at once").isTrue();
    }

    @Test
    void creatingTheMatchTwiceIsHarmless() {
        Server first = new Server("--krikbuzz.realtime.redis=false");
        first.bowl(3);
        Server second = new Server("--krikbuzz.realtime.redis=false");
        second.get(MatchLifecycle.class).create(matchId);
        assertThat(second.get(BallReplay.class).latestSeq(matchId)).isEqualTo(3);
    }

    /** Needs a real Redis: {@code TEST_REDIS_URL=redis://localhost:6379 mvn test}. */
    @Nested
    @EnabledIfEnvironmentVariable(named = "TEST_REDIS_URL", matches = ".+")
    class WithRedis {

        private Server connected() {
            // The catch-up is switched off in effect, so whatever arrives came over Redis.
            return new Server("--spring.data.redis.url=" + System.getenv("TEST_REDIS_URL"),
                    "--krikbuzz.realtime.redis=true", "--krikbuzz.realtime.catch-up=1h");
        }

        private void awaitRedis(Server from, PlainClient fan) {
            await().atMost(Duration.ofSeconds(10)).pollInterval(Duration.ofMillis(200)).until(() -> {
                from.bowl(1);
                return !fan.balls().isEmpty();
            });
        }

        @Test
        @DisplayName("a ball bowled on one server reaches 50 fans on another within a second")
        void fanOut() {
            Server first = connected();
            Server second = connected();
            List<PlainClient> fans = new ArrayList<>();
            try {
                for (int i = 0; i < 50; i++) {
                    fans.add(PlainClient.connect(second.port, matchId, 0));
                }
                awaitRedis(first, fans.getFirst());
                for (int i = 0; i < 10; i++) {
                    long started = System.nanoTime();
                    first.bowl(1);
                    long seq = first.get(BallReplay.class).latestSeq(matchId);
                    await().atMost(Duration.ofSeconds(5)).pollInterval(Duration.ofMillis(5))
                            .until(() -> fans.stream().allMatch(fan -> fan.seqs().contains(seq)));
                    assertThat(fans).allSatisfy(fan -> assertThat(Duration.ofNanos(fan.receivedAt(seq) - started))
                            .isLessThan(ONE_SECOND));
                }
                int last = (int) first.get(BallReplay.class).latestSeq(matchId);
                assertThat(fans).allSatisfy(fan -> assertThat(fan.seqs()).isEqualTo(range(last)));
            } finally {
                fans.forEach(PlainClient::close);
            }
        }

        @Test
        @DisplayName("chat crosses servers, and they share one rate limit")
        void chat() throws Exception {
            Server first = connected();
            Server second = connected();
            String path = "/api/matches/" + matchId + "/chat";
            try (StompClient reader = new StompClient(second.port, "?matchId=" + matchId + "&since=0", null)) {
                List<JsonNode> received = reader.subscribe("/topic/matches/" + matchId + "/chat");
                await().atMost(Duration.ofSeconds(10)).pollInterval(Duration.ofMillis(200)).until(() -> {
                    first.post(path, first.signUp(), Map.of("text", "anyone there?"));
                    return !received.isEmpty();
                });

                String fan = first.signUp();
                List<Integer> statuses = new ArrayList<>();
                for (int i = 0; i < 6; i++) {
                    Server either = i % 2 == 0 ? first : second;
                    statuses.add(either.post(path, fan, Map.of("text", "message " + i)).getStatusCode().value());
                }
                assertThat(statuses).containsExactly(201, 201, 201, 201, 201, 429);
                await().atMost(ONE_SECOND.multipliedBy(2)).untilAsserted(() ->
                        assertThat(received).extracting(message -> message.get("text").asText())
                                .filteredOn(text -> text.startsWith("message"))
                                .containsExactlyInAnyOrder("message 0", "message 1", "message 2", "message 3",
                                        "message 4"));
            }
        }

        @Test
        @DisplayName("the shared leaderboard shows new points straight after an over")
        void leaderboard() {
            Server first = connected();
            Server second = connected();
            String fan = first.signUp();
            first.post("/api/matches/" + matchId + "/predictions", fan, Map.of("over", 0, "bucket", "11+"));
            String board = "/api/matches/" + matchId + "/leaderboard";
            assertThat(second.http.getForObject(board, JsonNode.class).at("/leaderboard/0/points").asInt()).isZero();

            first.get(SimulationService.class).bowl(matchId, Outcome.SIX, 6);

            await().atMost(Duration.ofSeconds(3)).untilAsserted(() -> assertThat(second.http
                    .getForObject(board, JsonNode.class).at("/leaderboard/0/points").asInt()).isEqualTo(10));
        }
    }
}
