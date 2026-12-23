package com.krikbuzz.ball;

import com.krikbuzz.match.Delivery;
import com.krikbuzz.match.DeliveryResult;
import com.krikbuzz.match.Extras;
import com.krikbuzz.match.LiveScore;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.Review;
import com.krikbuzz.match.WicketFall;
import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * One committed delivery, never changed after it is written.
 *
 * @param seq      position in the match's gapless sequence, unique per match
 * @param delivery the raw facts, enough to rebuild the match state
 * @param score    the scoreboard straight after this ball
 */
@Document("balls")
public record Ball(
        @Id String id,
        String matchId,
        long seq,
        int cycle,
        int innings,
        int over,
        int ball,
        int runs,
        boolean legal,
        Extras extras,
        WicketFall wicket,
        String strikerId,
        Delivery delivery,
        String label,
        String text,
        Review review,
        LiveScore score,
        Instant createdAt) {

    static Ball of(Match match, long seq, DeliveryResult result, Instant at) {
        Delivery delivery = result.delivery();
        String text = delivery.review() == null ? result.text() : delivery.review().text() + " " + result.text();
        return new Ball(idOf(match.getId(), seq), match.getId(), seq, match.getCycle(), result.innings(),
                result.over(), result.ball(), delivery.totalRuns(), delivery.isLegal(),
                new Extras(delivery.wides(), delivery.noBalls(), delivery.byes(), delivery.legByes()),
                result.wicket(), result.strikerId(), delivery, delivery.label(), text, delivery.review(),
                result.score(), at);
    }

    static String idOf(String matchId, long seq) {
        return matchId + ":" + seq;
    }
}
