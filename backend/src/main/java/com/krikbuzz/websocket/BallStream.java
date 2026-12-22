package com.krikbuzz.websocket;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Queue;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

/**
 * One plain WebSocket client. Live balls wait here while the replay is being sent and follow it afterwards, so the
 * client sees each ball once and in ascending order.
 */
class BallStream {

    private static final Logger log = LoggerFactory.getLogger(BallStream.class);

    private final WebSocketSession session;
    private final String matchId;
    private final Queue<Frame> waiting = new ArrayDeque<>();
    private long lastSeq;
    private boolean replaying = true;
    private boolean draining;

    private record Frame(long seq, TextMessage message) {
    }

    BallStream(WebSocketSession session, String matchId, long lastSeq) {
        this.session = session;
        this.matchId = matchId;
        this.lastSeq = lastSeq;
    }

    String matchId() {
        return matchId;
    }

    long lastSeq() {
        return lastSeq;
    }

    /** Sends a stored ball straight away. Only the thread that runs the replay may call this. */
    void replay(long seq, TextMessage message) {
        send(new Frame(seq, message));
    }

    /** Lets the balls that arrived during the replay through. Returns true when the caller has to drain them. */
    synchronized boolean goLive() {
        replaying = false;
        return claimDraining();
    }

    /** Queues a live ball. Returns true when the caller has to arrange for {@link #drain} to run. */
    synchronized boolean offer(long seq, TextMessage message) {
        waiting.add(new Frame(seq, message));
        return !replaying && claimDraining();
    }

    private boolean claimDraining() {
        if (draining || waiting.isEmpty()) {
            return false;
        }
        draining = true;
        return true;
    }

    /** Sends everything that is waiting. At most one thread does this at a time, which keeps the order. */
    void drain() {
        for (Frame frame = next(); frame != null; frame = next()) {
            send(frame);
        }
    }

    private synchronized Frame next() {
        Frame frame = waiting.poll();
        draining = frame != null;
        return frame;
    }

    private void send(Frame frame) {
        if (frame.seq() <= lastSeq || !session.isOpen()) {
            return;
        }
        try {
            session.sendMessage(frame.message());
            lastSeq = frame.seq();
        } catch (IOException | RuntimeException e) {
            log.debug("Closing stream {}, which could not take ball {}: {}", session.getId(), frame.seq(),
                    e.getMessage());
            close();
        }
    }

    private void close() {
        try {
            session.close();
        } catch (IOException | RuntimeException e) {
            log.debug("Stream {} was already gone", session.getId());
        }
    }
}
