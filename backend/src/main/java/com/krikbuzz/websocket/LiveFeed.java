package com.krikbuzz.websocket;

import com.krikbuzz.ball.BallEvent;
import com.krikbuzz.ball.BallReplay;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Turns the balls that reach this server into one gapless, ordered stream per match, whatever order they arrive in.
 *
 * <p>Balls arrive directly from this server's own scoring and over Redis from the others. Redis Pub/Sub can drop or
 * repeat messages, so every ball is checked against the last sequence number: repeats are ignored and a gap is filled
 * from MongoDB. A regular catch-up finds balls whose message was lost altogether.
 */
@Component
public class LiveFeed {

    private static final Logger log = LoggerFactory.getLogger(LiveFeed.class);
    private static final int BATCH = 500;

    private final BallReplay replay;
    private final List<BallSubscriber> subscribers;
    private final Map<String, Cursor> cursors = new ConcurrentHashMap<>();

    /** Doubles as the lock that keeps the balls of one match in order. */
    private static final class Cursor {
        private long lastSeq;

        private Cursor(long lastSeq) {
            this.lastSeq = lastSeq;
        }
    }

    LiveFeed(BallReplay replay, List<BallSubscriber> subscribers) {
        this.replay = replay;
        this.subscribers = subscribers;
    }

    /**
     * Starts following a match. A client has to call this and register with its subscriber before it reads the replay.
     * Every ball is then in the replay, in the live stream, or in both.
     */
    public void follow(String matchId) {
        cursors.computeIfAbsent(matchId, id -> new Cursor(replay.latestSeq(id)));
    }

    public void accept(BallEvent ball) {
        Cursor cursor = cursors.get(ball.matchId());
        if (cursor == null) {
            return; // Nobody on this server is watching this match.
        }
        synchronized (cursor) {
            if (ball.seq() <= cursor.lastSeq) {
                return;
            }
            if (ball.seq() > cursor.lastSeq + 1) {
                log.info("Ball {} of match {} arrived after {}; reading the gap from MongoDB",
                        ball.seq(), ball.matchId(), cursor.lastSeq);
                catchUp(ball.matchId(), cursor);
            }
            if (ball.seq() > cursor.lastSeq) {
                deliver(ball, cursor);
            }
        }
    }

    @Scheduled(fixedDelayString = "${krikbuzz.realtime.catch-up:3s}")
    void catchUp() {
        cursors.forEach((matchId, cursor) -> {
            synchronized (cursor) {
                try {
                    catchUp(matchId, cursor);
                } catch (DataAccessException e) {
                    log.warn("Could not check match {} for missed balls: {}", matchId, e.getMessage());
                }
            }
        });
    }

    private void catchUp(String matchId, Cursor cursor) {
        List<BallEvent> missed;
        do {
            missed = replay.after(matchId, cursor.lastSeq, BATCH);
            missed.forEach(ball -> deliver(ball, cursor));
        } while (missed.size() == BATCH);
    }

    private void deliver(BallEvent ball, Cursor cursor) {
        cursor.lastSeq = ball.seq();
        for (BallSubscriber subscriber : subscribers) {
            try {
                subscriber.onBall(ball);
            } catch (RuntimeException e) {
                log.error("{} failed on ball {}", subscriber.getClass().getSimpleName(), ball.seq(), e);
            }
        }
    }
}
