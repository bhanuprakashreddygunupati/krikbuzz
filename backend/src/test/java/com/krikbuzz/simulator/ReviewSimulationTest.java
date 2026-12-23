package com.krikbuzz.simulator;

import static org.assertj.core.api.Assertions.assertThat;

import com.krikbuzz.match.Delivery;
import com.krikbuzz.match.DismissalType;
import com.krikbuzz.match.Innings;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchEngine;
import com.krikbuzz.match.ScriptedMatch;
import com.krikbuzz.match.Wicket;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Random;
import org.junit.jupiter.api.Test;

/** The third umpire of the random ball: reviews that are won change the call before the ball is scored. */
class ReviewSimulationTest {

    /** Hands out scripted doubles, which is all the review logic asks of chance(). */
    private static final class ScriptedRandom extends Random {
        private final Deque<Double> doubles;

        ScriptedRandom(double... values) {
            doubles = new ArrayDeque<>();
            for (double value : values) {
                doubles.addLast(value);
            }
        }

        @Override
        public double nextDouble() {
            return doubles.isEmpty() ? 0.5 : doubles.removeFirst();
        }
    }

    private final Match match = ScriptedMatch.chase().match();

    private SimulatedDeliveries with(double... chances) {
        return new SimulatedDeliveries(new MatchEngine(), new ScriptedRandom(chances));
    }

    private static Delivery wicket() {
        return Delivery.wicket("ind-11", new Wicket(DismissalType.CAUGHT, "ind-1", false));
    }

    @Test
    void aWonReviewTurnsAWicketIntoANotOut() {
        Innings innings = match.currentInnings();

        Delivery reviewed = with(0.1, 0.1).reviewed(innings, wicket());

        assertThat(reviewed.wicket()).isNull();
        assertThat(reviewed.review().won()).isTrue();
        assertThat(reviewed.review().originalOut()).isTrue();
        assertThat(reviewed.review().teamId()).isEqualTo(innings.getBattingTeamId());
    }

    @Test
    void aLostReviewLeavesTheWicketStanding() {
        Innings innings = match.currentInnings();

        Delivery reviewed = with(0.1, 0.9).reviewed(innings, wicket());

        assertThat(reviewed.wicket()).isNotNull();
        assertThat(reviewed.review().won()).isFalse();
    }

    @Test
    void mostBallsAreNeverReviewed() {
        Innings innings = match.currentInnings();

        assertThat(with(0.9).reviewed(innings, wicket()).review()).isNull();
        assertThat(with(0.9).reviewed(innings, Delivery.runs("ind-11", 2)).review()).isNull();
    }

    @Test
    void theFieldingSideCanReviewACloseNotOutAndWinIt() {
        Innings innings = match.currentInnings();

        Delivery reviewed = with(0.01, 0.1).reviewed(innings, Delivery.runs("ind-11", 0));

        assertThat(reviewed.wicket()).isNotNull();
        assertThat(reviewed.review().won()).isTrue();
        assertThat(reviewed.review().originalOut()).isFalse();
        assertThat(reviewed.review().teamId()).isEqualTo(innings.getBowlingTeamId());
    }

    @Test
    void extrasAndBoundariesAreNeverReviewed() {
        Innings innings = match.currentInnings();

        assertThat(with(0.01, 0.1).reviewed(innings, Delivery.wide("ind-11", 0)).review()).isNull();
        assertThat(with(0.01, 0.1).reviewed(innings, Delivery.runs("ind-11", 4)).review()).isNull();
    }

    @Test
    void anAdminCanForceAReviewThatIsOverturned() {
        Delivery delivery = with().next(match, Outcome.REVIEW_WON);

        assertThat(delivery.wicket()).isNull();
        assertThat(delivery.review()).isNotNull();
        assertThat(delivery.review().won()).isTrue();
        assertThat(delivery.review().originalOut()).isTrue();
    }

    @Test
    void anAdminCanForceAReviewThatStands() {
        Delivery delivery = with().next(match, Outcome.REVIEW_LOST);

        assertThat(delivery.wicket()).isNotNull();
        assertThat(delivery.review()).isNotNull();
        assertThat(delivery.review().won()).isFalse();
        assertThat(delivery.review().originalOut()).isTrue();
    }
}
