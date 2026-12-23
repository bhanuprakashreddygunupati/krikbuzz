package com.krikbuzz.ball;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import com.krikbuzz.match.Extras;
import com.krikbuzz.match.LiveScore;
import com.krikbuzz.match.Review;
import com.krikbuzz.match.WicketFall;
import java.time.Instant;

/**
 * A ball as clients see it, over REST and WebSocket alike. The fields up to {@code isLegal} are the published
 * contract. The rest is extra detail, so the scoreboard can update without another request.
 */
@JsonPropertyOrder({"type", "seq", "matchId", "innings", "over", "ball", "runs", "isWicket", "isLegal", "review"})
public record BallEvent(
        String type,
        long seq,
        String matchId,
        int innings,
        int over,
        int ball,
        int runs,
        @JsonProperty("isWicket") boolean wicketFell,
        @JsonProperty("isLegal") boolean legal,
        int cycle,
        int batRuns,
        String label,
        String text,
        Extras extras,
        WicketFall wicket,
        Review review,
        LiveScore score,
        Instant at) {

    public static BallEvent from(Ball ball) {
        return new BallEvent("ball", ball.seq(), ball.matchId(), ball.innings(), ball.over(), ball.ball(),
                ball.runs(), ball.wicket() != null, ball.legal(), ball.cycle(), ball.delivery().batRuns(),
                ball.label(), ball.text(), ball.extras(), ball.wicket(), ball.review(), ball.score(),
                ball.createdAt());
    }
}
