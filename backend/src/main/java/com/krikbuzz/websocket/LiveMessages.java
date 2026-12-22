package com.krikbuzz.websocket;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.config.CoreConfig.ServerId;
import java.util.Locale;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

/**
 * Sends everything apart from balls to connected fans, whichever server they are on. These messages are not replayed.
 * A client that was away reads the current state over REST instead.
 */
@Component
public class LiveMessages {

    public enum Topic { COMMENTARY, CHAT, LEADERBOARD, STATE }

    /** What travels between servers. */
    record Envelope(String origin, String destination, JsonNode payload) {
    }

    private final SimpMessagingTemplate messaging;
    private final RedisRelay relay;
    private final ObjectMapper json;
    private final String serverId;

    LiveMessages(SimpMessagingTemplate messaging, RedisRelay relay, ObjectMapper json, ServerId serverId) {
        this.messaging = messaging;
        this.relay = relay;
        this.json = json;
        this.serverId = serverId.value();
    }

    public void toMatch(String matchId, Topic topic, Object payload) {
        Envelope envelope = new Envelope(serverId,
                "/topic/matches/%s/%s".formatted(matchId, topic.name().toLowerCase(Locale.ROOT)),
                json.valueToTree(payload));
        deliver(envelope);
        relay.send(RedisRelay.MESSAGES, envelope);
    }

    void receive(Envelope envelope) {
        if (!envelope.origin().equals(serverId)) {
            deliver(envelope);
        }
    }

    private void deliver(Envelope envelope) {
        messaging.convertAndSend(envelope.destination(), envelope.payload());
    }
}
