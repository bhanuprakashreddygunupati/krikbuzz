package com.krikbuzz.websocket;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krikbuzz.ball.BallEvent;
import com.krikbuzz.ball.BallReplay;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * Serves {@code /ws?matchId=demo&since=0} to clients that do not speak STOMP. Each ball is one JSON text message:
 * first the balls after {@code since}, then live ones.
 */
@Component
class BallStreamHandler extends TextWebSocketHandler implements BallSubscriber {

    private static final Logger log = LoggerFactory.getLogger(BallStreamHandler.class);

    private final ObjectProvider<LiveFeed> feed;
    private final BallReplay balls;
    private final Replays replays;
    private final ObjectMapper json;
    private final TaskExecutor sender;
    private final Map<String, BallStream> streams = new ConcurrentHashMap<>();
    private final Map<String, Set<BallStream>> byMatch = new ConcurrentHashMap<>();

    BallStreamHandler(ObjectProvider<LiveFeed> feed, BallReplay balls, Replays replays, ObjectMapper json,
            @Qualifier("ballSender") TaskExecutor sender) {
        this.feed = feed;
        this.balls = balls;
        this.replays = replays;
        this.json = json;
        this.sender = sender;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        StreamRequest request = (StreamRequest) session.getAttributes().get(StreamRequest.ATTRIBUTE);
        long since = request.since().orElseGet(() -> balls.latestSeq(request.matchId()));
        BallStream stream = new BallStream(session, request.matchId(), since);
        streams.put(session.getId(), stream);
        feed.getObject().follow(request.matchId());
        byMatch.computeIfAbsent(request.matchId(), id -> ConcurrentHashMap.newKeySet()).add(stream);
        sender.execute(() -> replay(stream, session));
    }

    private void replay(BallStream stream, WebSocketSession session) {
        try {
            replays.send(stream.matchId(), stream.lastSeq(),
                    ball -> stream.replay(ball.seq(), toMessage(ball)));
        } catch (RuntimeException e) {
            log.warn("The replay for stream {} failed: {}", session.getId(), e.getMessage());
            closeQuietly(session);
            return;
        }
        if (stream.goLive()) {
            stream.drain();
        }
    }

    @Override
    public void onBall(BallEvent ball) {
        Set<BallStream> watching = byMatch.getOrDefault(ball.matchId(), Set.of());
        if (watching.isEmpty()) {
            return;
        }
        TextMessage message = toMessage(ball); // Serialized once and shared by all clients.
        for (BallStream stream : watching) {
            if (stream.offer(ball.seq(), message)) {
                sender.execute(stream::drain);
            }
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        BallStream stream = streams.remove(session.getId());
        if (stream != null) {
            byMatch.getOrDefault(stream.matchId(), Set.of()).remove(stream);
        }
    }

    private TextMessage toMessage(BallEvent ball) {
        try {
            return new TextMessage(json.writeValueAsString(ball));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Ball " + ball.seq() + " cannot be written as JSON", e);
        }
    }

    private static void closeQuietly(WebSocketSession session) {
        try {
            session.close(CloseStatus.SERVER_ERROR);
        } catch (Exception e) {
            log.debug("Stream {} was already gone", session.getId());
        }
    }
}
