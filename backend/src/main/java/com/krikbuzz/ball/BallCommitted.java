package com.krikbuzz.ball;

import com.krikbuzz.match.Match;

/**
 * Raised once a ball is stored and on its way to fans. Predictions, commentary and notifications listen to it, so
 * none of them can hold up the live score.
 *
 * @param match state after the ball; treat it as read-only
 */
public record BallCommitted(
        Match match,
        Ball ball,
        boolean overFinished,
        boolean inningsFinished,
        boolean matchFinished) {
}
