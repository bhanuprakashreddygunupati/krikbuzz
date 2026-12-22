package com.krikbuzz.websocket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.IntegrationTest;
import com.krikbuzz.PlainClient;
import com.krikbuzz.StompClient;
import com.krikbuzz.ball.Ball;
import com.krikbuzz.simulator.Outcome;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class RealtimeTest extends IntegrationTest {

    private static final Duration ONE_SECOND = Duration.ofSeconds(1);

    private final List<AutoCloseable> clients = new CopyOnWriteArrayList<>();

    @AfterEach
    void disconnect() throws Exception {
        for (AutoCloseable client : clients) {
            client.close();
        }
    }

    private PlainClient plain(long since) {
        PlainClient client = PlainClient.connect(port, matchId, since);
        clients.add(client);
        return client;
    }

    private StompClient stomp(long since, String token) throws Exception {
        StompClient client = new StompClient(port, "?matchId=%s&since=%d".formatted(matchId, since), token);
        clients.add(client);
        return client;
    }

    private String topic() {
        return "/topic/matches/%s/balls".formatted(matchId);
    }

    @Test
    @DisplayName("50 WebSocket clients all receive each ball within 1 second")
    void fiftyClientsGetEveryBallInTime() {
        List<PlainClient> fans = new ArrayList<>();
        for (int i = 0; i < 50; i++) {
            fans.add(plain(0));
        }

        for (int i = 1; i <= 20; i++) {
            long started = System.nanoTime();
            long seq = bowl(Outcome.RANDOM).seq();
            await().atMost(Duration.ofSeconds(5)).pollInterval(Duration.ofMillis(5))
                    .until(() -> fans.stream().allMatch(fan -> fan.seqs().contains(seq)));
            long slowest = fans.stream().mapToLong(fan -> fan.receivedAt(seq)).max().orElseThrow();
            assertThat(Duration.ofNanos(slowest - started)).as("ball %d", seq).isLessThan(ONE_SECOND);
        }

        assertThat(fans).allSatisfy(fan -> assertThat(fan.seqs()).isEqualTo(range(1, 20)));
    }

    @Test
    @DisplayName("a client that missed 10 balls gets all 10 in order when it reconnects")
    void missedBallsAreReplayedInOrder() {
        PlainClient before = plain(0);
        bowl(Outcome.RANDOM, 5);
        await().atMost(ONE_SECOND).until(() -> before.seqs().size() == 5);
        before.close();
        bowl(Outcome.RANDOM, 10);

        PlainClient after = plain(5);

        await().atMost(ONE_SECOND).until(() -> after.seqs().size() >= 10);
        assertThat(after.seqs()).isEqualTo(range(6, 15));
        bowl(Outcome.RANDOM);
        await().atMost(ONE_SECOND).until(() -> after.seqs().size() == 11);
        assertThat(after.seqs()).as("then live balls follow").isEqualTo(range(6, 16));
    }

    @Test
    @DisplayName("STOMP: missed balls arrive on /user/queue/replay, live ones on the match topic")
    void stompClientsGetTheReplayToo() throws Exception {
        bowl(Outcome.RANDOM, 15);
        StompClient fan = stomp(5, null);
        StompClient bystander = stomp(15, null);

        List<JsonNode> live = fan.subscribe(topic());
        List<JsonNode> replay = fan.subscribe("/user/queue/replay");
        List<JsonNode> othersReplay = bystander.subscribe("/user/queue/replay");

        await().atMost(ONE_SECOND).until(() -> replay.size() >= 10);
        assertThat(StompClient.seqs(replay)).isEqualTo(range(6, 15));
        bowl(Outcome.RANDOM, 3);
        await().atMost(ONE_SECOND).until(() -> live.size() == 3);
        assertThat(StompClient.seqs(live)).isEqualTo(range(16, 18));
        assertThat(replay).hasSize(10);
        assertThat(othersReplay).as("a replay is private").isEmpty();
    }

    @Test
    @DisplayName("clients that connect while balls are bowled miss none and see none twice")
    void reconnectionRaces() throws Exception {
        int total = 150;
        ExecutorService pool = Executors.newFixedThreadPool(9);
        try {
            Future<?> bowling = pool.submit(() -> {
                for (int i = 0; i < total; i++) {
                    bowl(Outcome.RANDOM);
                }
            });
            List<Future<PlainClient>> connecting = new ArrayList<>();
            for (int i = 0; i < 40; i++) {
                Thread.sleep(10);
                connecting.add(pool.submit(() -> plain(0)));
            }
            bowling.get();
            for (Future<PlainClient> connection : connecting) {
                PlainClient fan = connection.get();
                await().atMost(Duration.ofSeconds(5)).until(() -> fan.seqs().size() >= total);
                assertThat(fan.seqs()).isEqualTo(range(1, total));
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("STOMP: topic and replay together contain every ball, whenever the client connects")
    void stompReconnectionRaces() throws Exception {
        int total = 120;
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            Future<?> bowling = pool.submit(() -> {
                for (int i = 0; i < total; i++) {
                    bowl(Outcome.RANDOM);
                }
            });
            record Fan(List<JsonNode> live, List<JsonNode> replay) {
            }
            List<Fan> fans = new ArrayList<>();
            while (!bowling.isDone()) {
                StompClient client = stomp(0, null);
                fans.add(new Fan(client.subscribe(topic()), client.subscribe("/user/queue/replay")));
            }
            bowling.get();
            assertThat(fans).hasSizeGreaterThan(5);
            for (Fan fan : fans) {
                await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> {
                    List<Long> merged = new ArrayList<>(StompClient.seqs(fan.live()));
                    merged.addAll(StompClient.seqs(fan.replay()));
                    assertThat(merged.stream().distinct().sorted().toList()).isEqualTo(range(1, total));
                });
                assertThat(StompClient.seqs(fan.live())).isSorted();
                assertThat(StompClient.seqs(fan.replay())).isSorted();
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void eventsHaveThePublishedShape() {
        PlainClient fan = plain(0);
        Ball ball = bowl(Outcome.FOUR);
        await().atMost(ONE_SECOND).until(() -> fan.balls().size() == 1);

        JsonNode event = fan.balls().getFirst();
        assertThat(event.get("type").asText()).isEqualTo("ball");
        assertThat(event.get("seq").asLong()).isEqualTo(ball.seq());
        assertThat(event.get("matchId").asText()).isEqualTo(matchId);
        assertThat(event.get("innings").asInt()).isEqualTo(1);
        assertThat(event.get("over").asInt()).isZero();
        assertThat(event.get("ball").asInt()).isEqualTo(1);
        assertThat(event.get("runs").asInt()).isEqualTo(4);
        assertThat(event.get("isWicket").asBoolean()).isFalse();
        assertThat(event.get("isLegal").asBoolean()).isTrue();
        assertThat(get(matchPath + "/balls?since=0", null).getBody().get("balls").get(0))
                .as("REST returns the same event").isEqualTo(event);
    }

    @Test
    void withoutSinceOnlyLiveBallsAreSent() {
        bowl(Outcome.RANDOM, 3);
        PlainClient fan = PlainClient.connect(port, "matchId=" + matchId);
        clients.add(fan);
        // The connection is registered asynchronously, so keep bowling until a ball arrives.
        await().atMost(Duration.ofSeconds(5)).until(() -> {
            bowl(Outcome.RANDOM);
            return !fan.balls().isEmpty();
        });
        assertThat(fan.seqs().getFirst()).isGreaterThan(3);
    }

    @Test
    void badConnectionRequestsAreRefused() {
        assertThatThrownBy(() -> PlainClient.connect(port, "matchId=unknown&since=0")).hasStackTraceContaining("404");
        assertThatThrownBy(() -> PlainClient.connect(port, "matchId=" + matchId + "&since=abc")).hasStackTraceContaining("400");
    }

    @Test
    @DisplayName("nobody can forge a ball by sending to the broker")
    void clientsCannotPublish() throws Exception {
        bowl(Outcome.ONE);
        StompClient victim = stomp(0, null);
        List<JsonNode> seen = victim.subscribe(topic());
        List<JsonNode> replay = victim.subscribe("/user/queue/replay");
        await().atMost(ONE_SECOND).until(() -> replay.size() == 1); // The live subscription is active as well now.
        StompClient attacker = stomp(0, signUp());
        Map<String, Object> forged = Map.of("type", "ball", "seq", 999, "runs", 6);
        attacker.send(topic(), forged);
        attacker.send("/app/anything", forged);
        // Frames are handled in order, so this answer proves that the two above have been dealt with.
        List<JsonNode> answer = attacker.subscribe("/user/queue/replay");
        await().atMost(ONE_SECOND).until(() -> answer.size() == 1);

        bowl(Outcome.ONE);
        await().atMost(ONE_SECOND).until(() -> !seen.isEmpty());
        assertThat(StompClient.seqs(seen)).containsExactly(2L);
    }

    @Test
    void onlyPublishedDestinationsCanBeFollowed() throws Exception {
        StompClient nosy = stomp(0, null);
        List<JsonNode> everything = nosy.subscribe("/topic/**");
        List<JsonNode> queues = nosy.subscribe("/queue/**");
        List<JsonNode> allowed = nosy.subscribe(topic());
        // The broker registers a subscription asynchronously, so keep bowling until a ball arrives.
        await().atMost(Duration.ofSeconds(5)).until(() -> {
            bowl(Outcome.ONE);
            return !allowed.isEmpty();
        });
        assertThat(everything).isEmpty();
        assertThat(queues).isEmpty();
    }
}
