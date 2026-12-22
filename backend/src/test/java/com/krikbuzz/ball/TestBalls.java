package com.krikbuzz.ball;

import com.krikbuzz.match.DeliveryResult;
import com.krikbuzz.match.Match;
import java.time.Instant;

/** Makes stored balls without a database. */
public final class TestBalls {

    private static final Instant START = Instant.parse("2026-01-01T12:00:00Z");

    private TestBalls() {
    }

    public static Ball of(Match match, DeliveryResult result) {
        long seq = match.getLastSeq() + 1;
        return Ball.of(match, seq, result, START.plusSeconds(seq));
    }
}
