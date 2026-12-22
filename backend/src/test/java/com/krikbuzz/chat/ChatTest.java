package com.krikbuzz.chat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.fasterxml.jackson.databind.JsonNode;
import com.krikbuzz.IntegrationTest;
import com.krikbuzz.StompClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

class ChatTest extends IntegrationTest {

    private ResponseEntity<JsonNode> say(String token, String text) {
        return post(matchPath + "/chat", token, Map.of("text", text));
    }

    private JsonNode messages() {
        return get(matchPath + "/chat", null).getBody().get("messages");
    }

    @Test
    @DisplayName("the sixth message within 10 seconds is refused")
    void sixMessagesTriggerTheRateLimit() {
        String fan = signUp();
        for (int i = 1; i <= 5; i++) {
            assertThat(say(fan, "Come on! " + i).getStatusCode().value()).isEqualTo(201);
        }

        ResponseEntity<JsonNode> sixth = say(fan, "Come on! 6");

        assertThat(sixth.getStatusCode().value()).isEqualTo(429);
        assertThat(sixth.getBody().get("error").asText()).isEqualTo("RATE_LIMITED");
        assertThat(sixth.getBody().get("retryAfterMs").asLong()).isBetween(1L, 10_000L);
        assertThat(sixth.getHeaders().getFirst("Retry-After")).isNotNull();
        assertThat(messages()).hasSize(5);
        assertThat(say(signUp(), "Different fan").getStatusCode().value()).isEqualTo(201);
    }

    @Test
    @DisplayName("an abusive message returns 422 and is neither stored nor broadcast")
    void abuseIsBlocked() throws Exception {
        String fan = signUp();
        try (StompClient reader = new StompClient(port, "?matchId=" + matchId + "&since=0", null)) {
            List<JsonNode> received = reader.subscribe("/topic/matches/" + matchId + "/chat");
            await().atMost(Duration.ofSeconds(5)).until(() -> {
                say(signUp(), "What a match");
                return !received.isEmpty();
            });

            ResponseEntity<JsonNode> response = say(fan, "you are an idiot");
            say(fan, "good shot");

            assertThat(response.getStatusCode().value()).isEqualTo(422);
            assertThat(response.getBody().get("error").asText()).isEqualTo("MESSAGE_BLOCKED");
            await().atMost(Duration.ofSeconds(2)).until(() -> received.getLast().get("text").asText().equals("good shot"));
            assertThat(received).extracting(message -> message.get("text").asText()).doesNotContain("you are an idiot");
        }
        assertThat(messages()).extracting(message -> message.get("text").asText())
                .contains("good shot").doesNotContain("you are an idiot");
    }

    @Test
    void messagesAreListedOldestFirstWithTheirAuthor() {
        String fan = signUp();
        say(fan, "  first  ");
        say(fan, "second");

        assertThat(messages()).extracting(message -> message.get("text").asText()).containsExactly("first", "second");
        assertThat(messages().get(0).get("name").asText()).isEqualTo("Asha");
        assertThat(messages().get(0).get("matchId").asText()).isEqualTo(matchId);
    }

    @Test
    void emptyLongAndAnonymousMessagesAreRefused() {
        String fan = signUp();
        assertThat(say(fan, "   ").getStatusCode().value()).isEqualTo(400);
        assertThat(say(fan, "x".repeat(281)).getStatusCode().value()).isEqualTo(400);
        assertThat(say(null, "hello").getStatusCode().value()).isEqualTo(401);
    }
}
