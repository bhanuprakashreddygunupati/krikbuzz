package com.krikbuzz;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.ball.Ball;
import com.krikbuzz.match.MatchLifecycle;
import com.krikbuzz.simulator.Outcome;
import com.krikbuzz.simulator.SimulationService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** Runs the whole application on a random port. The simulator is off, so a test decides when a ball is bowled. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "krikbuzz.simulator.enabled=false",
    "krikbuzz.realtime.redis=false",
    "krikbuzz.security.admin-email=admin@test.local",
    "krikbuzz.security.admin-password=admin-password",
})
public abstract class IntegrationTest {

    /** A match of its own for every test, so that tests cannot disturb each other. */
    protected final String matchId = "match-" + UUID.randomUUID();
    protected final String matchPath = "/api/matches/" + matchId;

    @LocalServerPort
    protected int port;
    @Autowired
    protected TestRestTemplate http;
    @Autowired
    protected SimulationService simulation;
    @Autowired
    protected MatchLifecycle lifecycle;
    @Autowired
    protected MongoTemplate mongo;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.data.mongodb.uri", TestDatabase::freshUri);
    }

    @BeforeEach
    void createMatch() {
        lifecycle.create(matchId);
    }

    protected Ball bowl(Outcome outcome) {
        return bowl(outcome, 1).getFirst();
    }

    protected List<Ball> bowl(Outcome outcome, int count) {
        return simulation.bowl(matchId, outcome, count);
    }

    /** Registers a new fan and returns the token. */
    protected String signUp() {
        ResponseEntity<JsonNode> response = post("/api/auth/signup", null, Map.of("name", "Asha",
                "email", UUID.randomUUID() + "@test.local", "password", "correct horse"));
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        return response.getBody().get("token").asText();
    }

    protected String logInAsAdmin() {
        return post("/api/auth/login", null, Map.of("email", "admin@test.local", "password", "admin-password"))
                .getBody().get("token").asText();
    }

    protected ResponseEntity<JsonNode> post(String path, String token, Object body) {
        return exchange(HttpMethod.POST, path, token, body);
    }

    protected ResponseEntity<JsonNode> get(String path, String token) {
        return exchange(HttpMethod.GET, path, token, null);
    }

    private ResponseEntity<JsonNode> exchange(HttpMethod method, String path, String token, Object body) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return http.exchange(path, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    protected static List<Long> range(long first, long last) {
        return IntStream.rangeClosed((int) first, (int) last).mapToObj(Long::valueOf).toList();
    }
}
