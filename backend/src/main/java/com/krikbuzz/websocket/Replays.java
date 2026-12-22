package com.krikbuzz.websocket;

import com.krikbuzz.ball.BallEvent;
import com.krikbuzz.ball.BallReplay;
import com.krikbuzz.config.KrikbuzzProperties;
import java.util.List;
import java.util.function.Consumer;
import org.springframework.stereotype.Component;

/** Reads the balls a reconnecting client missed, in small batches so that a long gap does not fill the memory. */
@Component
class Replays {

    private static final int BATCH = 200;

    private final BallReplay balls;
    private final int limit;

    Replays(BallReplay balls, KrikbuzzProperties properties) {
        this.balls = balls;
        this.limit = properties.realtime().replayLimit();
    }

    /**
     * Passes every ball after {@code since} to {@code send}, oldest first. Only the most recent balls are sent to a
     * client that is further behind than the replay limit.
     */
    void send(String matchId, long since, Consumer<BallEvent> send) {
        long cursor = Math.max(since, balls.latestSeq(matchId) - limit);
        List<BallEvent> batch;
        do {
            batch = balls.after(matchId, cursor, BATCH);
            batch.forEach(send);
            cursor = batch.isEmpty() ? cursor : batch.getLast().seq();
        } while (batch.size() == BATCH);
    }
}
