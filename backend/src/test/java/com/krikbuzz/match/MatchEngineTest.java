package com.krikbuzz.match;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.krikbuzz.match.Toss.Decision;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class MatchEngineTest {

    private static final String BUMRAH = "ind-11";
    private static final String SINGH = "ind-10";
    private static final String HEAD = "aus-1";
    private static final String WARNER = "aus-2";
    private static final String MARSH = "aus-3";
    private static final String KEEPER = "ind-5";

    private final MatchEngine engine = new MatchEngine();
    private Match match;

    @BeforeEach
    void australiaBatFirst() {
        match = DemoMatch.create(DemoMatch.ID);
        engine.begin(match, Toss.of(DemoMatch.AUSTRALIA, Decision.BAT));
    }

    private DeliveryResult bowl(Delivery delivery) {
        return engine.apply(match, delivery);
    }

    private void bowl(String bowlerId, int... runs) {
        for (int each : runs) {
            bowl(Delivery.runs(bowlerId, each));
        }
    }

    private Innings innings() {
        return match.currentInnings();
    }

    @Nested
    class CountingBalls {

        @Test
        @DisplayName("six legal deliveries advance the over")
        void sixLegalBallsMakeAnOver() {
            bowl(BUMRAH, 0, 1, 0, 4, 0);
            assertThat(match.getCurrentScore().overs()).isEqualTo("0.5");

            DeliveryResult sixth = bowl(Delivery.runs(BUMRAH, 2));

            assertThat(sixth.over()).isZero();
            assertThat(sixth.ball()).isEqualTo(6);
            assertThat(sixth.overFinished()).isTrue();
            assertThat(match.getCurrentScore().overs()).isEqualTo("1");
            assertThat(bowl(Delivery.runs(SINGH, 0)).over()).isEqualTo(1);
        }

        @Test
        @DisplayName("a wide leaves the legal ball count unchanged")
        void wideIsNotALegalBall() {
            bowl(BUMRAH, 0, 0);

            DeliveryResult wide = bowl(Delivery.wide(BUMRAH, 0));

            assertThat(innings().getLegalBalls()).isEqualTo(2);
            assertThat(innings().getRuns()).isEqualTo(1);
            assertThat(wide.ball()).as("the wide is the third ball").isEqualTo(3);
            assertThat(bowl(Delivery.runs(BUMRAH, 0)).ball()).as("and has to be bowled again").isEqualTo(3);
            assertThat(innings().batterLine(HEAD).orElseThrow().balls()).as("a wide is not faced").isEqualTo(3);
        }

        @Test
        void noBallIsNotLegalButIsFaced() {
            bowl(Delivery.noBall(BUMRAH, 4));

            assertThat(innings().getLegalBalls()).isZero();
            assertThat(innings().getRuns()).isEqualTo(5);
            BatterLine head = innings().batterLine(HEAD).orElseThrow();
            assertThat(head.runs()).isEqualTo(4);
            assertThat(head.balls()).isEqualTo(1);
            assertThat(innings().getExtras().noBalls()).isEqualTo(1);
        }

        @Test
        @DisplayName("six deliveries including a wicket give the right score and wicket count")
        void overWithAWicket() {
            bowl(BUMRAH, 1, 4);
            bowl(Delivery.wicket(BUMRAH, Wicket.of(DismissalType.BOWLED, null)));
            bowl(BUMRAH, 0, 6, 1);

            assertThat(innings().getRuns()).isEqualTo(12);
            assertThat(innings().getWickets()).isEqualTo(1);
            assertThat(innings().getLegalBalls()).isEqualTo(6);
            assertThat(innings().latestOver().orElseThrow().deliveries()).containsExactly("1", "4", "W", "0", "6", "1");
            BowlerLine bumrah = innings().bowlerLine(BUMRAH).orElseThrow();
            assertThat(bumrah.runs()).isEqualTo(12);
            assertThat(bumrah.wickets()).isEqualTo(1);
            assertThat(bumrah.overs()).isEqualTo("1");
        }

        @ParameterizedTest
        @CsvSource({"0, 0", "5, 0.5", "6, 1", "104, 17.2", "120, 20"})
        void oversAreWrittenTheCricketWay(int legalBalls, String written) {
            assertThat(Overs.format(legalBalls)).isEqualTo(written);
        }

        @Test
        void runRateUsesLegalBallsAndNotTheWrittenOvers() {
            // 156 from 17.2 overs. Dividing by the decimal 17.2 would wrongly give 9.07.
            assertThat(Overs.rate(156, 104)).isEqualTo(9.0);
            assertThat(Overs.rate(0, 0)).isZero();
        }
    }

    @Nested
    class Strike {

        @ParameterizedTest
        @CsvSource({"0, aus-1", "1, aus-2", "2, aus-1", "3, aus-2", "4, aus-1", "6, aus-1"})
        void oddRunsSwapTheBatters(int runs, String onStrike) {
            bowl(BUMRAH, runs);
            assertThat(innings().getStrikerId()).isEqualTo(onStrike);
        }

        @Test
        void battersSwapAtTheEndOfTheOver() {
            bowl(BUMRAH, 0, 0, 0, 0, 0, 0);
            assertThat(innings().getStrikerId()).isEqualTo(WARNER);

            bowl(SINGH, 0, 0, 0, 0, 0, 1);
            assertThat(innings().getStrikerId()).as("a single off the last ball keeps the strike").isEqualTo(WARNER);
        }

        @Test
        void byesSwapTheBattersButBoundaryByesDoNot() {
            bowl(Delivery.byes(BUMRAH, 1));
            assertThat(innings().getStrikerId()).isEqualTo(WARNER);
            bowl(Delivery.byes(BUMRAH, 4));
            assertThat(innings().getStrikerId()).isEqualTo(WARNER);
            assertThat(innings().bowlerLine(BUMRAH).orElseThrow().runs()).as("byes are not conceded").isZero();
            assertThat(innings().getRuns()).isEqualTo(5);
        }

        @Test
        void newBatterTakesStrikeAfterACatch() {
            bowl(Delivery.wicket(BUMRAH, Wicket.of(DismissalType.CAUGHT, KEEPER)));

            assertThat(innings().getStrikerId()).isEqualTo(MARSH);
            assertThat(innings().batterLine(HEAD).orElseThrow().dismissal()).isEqualTo("c Pant b Bumrah");
        }

        /**
         * On the first run the non-striker is running to the striker's end, on the second run the striker is. The new
         * batter always goes to the end where the wicket fell.
         */
        @ParameterizedTest(name = "{0} run(s) completed, wicket broken at the striker''s end: {1}")
        @CsvSource({
            "0, true,  aus-2, aus-3",
            "0, false, aus-1, aus-2",
            "1, true,  aus-1, aus-3",
            "1, false, aus-2, aus-1",
        })
        void runOutsPutTheRightBatterOut(int completed, boolean strikersEnd, String out, String onStrike) {
            DeliveryResult result = bowl(new Delivery(BUMRAH, DeliveryType.LEGAL, completed, 0, 0, 0,
                    Wicket.runOut(KEEPER, strikersEnd)));

            assertThat(result.wicket().batter().playerId()).isEqualTo(out);
            assertThat(innings().getStrikerId()).isEqualTo(onStrike);
            assertThat(innings().getRuns()).isEqualTo(completed);
            assertThat(innings().bowlerLine(BUMRAH).orElseThrow().wickets()).as("not the bowler's wicket").isZero();
        }
    }

    @Nested
    class DismissalRules {

        @Test
        void nobodyIsBowledOffANoBall() {
            Wicket bowled = Wicket.of(DismissalType.BOWLED, null);
            assertThatIllegalArgumentException().isThrownBy(() ->
                    bowl(new Delivery(BUMRAH, DeliveryType.NO_BALL, 0, 0, 0, 0, bowled)));
            assertThat(innings().getWickets()).isZero();
        }

        @Test
        void nobodyIsCaughtOffAWideButAStumpingCounts() {
            assertThatIllegalArgumentException().isThrownBy(() -> bowl(new Delivery(BUMRAH, DeliveryType.WIDE, 0, 0, 0,
                    0, Wicket.of(DismissalType.CAUGHT, KEEPER))));

            bowl(new Delivery(BUMRAH, DeliveryType.WIDE, 0, 0, 0, 0, Wicket.of(DismissalType.STUMPED, KEEPER)));

            assertThat(innings().getWickets()).isEqualTo(1);
            assertThat(innings().getLegalBalls()).isZero();
        }

        @Test
        void freeHitFollowsANoBallAndSurvivesAWide() {
            bowl(Delivery.noBall(BUMRAH, 0));
            assertThat(innings().isFreeHit()).isTrue();
            bowl(Delivery.wide(BUMRAH, 0));
            assertThat(innings().isFreeHit()).as("the free hit has not been bowled yet").isTrue();
            assertThatIllegalArgumentException().isThrownBy(() ->
                    bowl(Delivery.wicket(BUMRAH, Wicket.of(DismissalType.LBW, null))));
            bowl(BUMRAH, 0);
            assertThat(innings().isFreeHit()).isFalse();
        }
    }

    @Nested
    class Bowling {

        @Test
        void oneBowlerCannotBowlTwoOversInARow() {
            bowl(BUMRAH, 0, 0, 0, 0, 0, 0);
            assertThatIllegalArgumentException().isThrownBy(() -> bowl(BUMRAH, 0));
        }

        @Test
        void oversCannotBeShared() {
            bowl(BUMRAH, 0);
            assertThatIllegalArgumentException().isThrownBy(() -> bowl(SINGH, 0));
        }

        @Test
        void fourOversIsTheLimit() {
            for (int over = 0; over < 8; over++) {
                bowl(over % 2 == 0 ? BUMRAH : SINGH, 0, 0, 0, 0, 0, 0);
            }
            assertThat(engine.eligibleBowlers(match)).extracting(Player::id).doesNotContain(BUMRAH, SINGH).isNotEmpty();
        }

        @Test
        void maidensIgnoreByesButNotWides() {
            bowl(BUMRAH, 0, 0, 0, 0, 0);
            bowl(Delivery.legByes(BUMRAH, 1));
            assertThat(innings().bowlerLine(BUMRAH).orElseThrow().maidens()).isEqualTo(1);

            bowl(Delivery.wide(SINGH, 0));
            bowl(SINGH, 0, 0, 0, 0, 0, 0);
            assertThat(innings().bowlerLine(SINGH).orElseThrow().maidens()).isZero();
        }
    }

    @Nested
    class EndOfInnings {

        private void bowlOvers(int overs, int runsPerBall) {
            for (int i = 0; i < overs; i++) {
                String bowler = engine.eligibleBowlers(match).stream()
                        .min((a, b) -> balls(a) - balls(b)).orElseThrow().id();
                bowl(bowler, runsPerBall, runsPerBall, runsPerBall, runsPerBall, runsPerBall, runsPerBall);
            }
        }

        private int balls(Player player) {
            return innings().bowlerLine(player.id()).map(BowlerLine::balls).orElse(0);
        }

        @Test
        void inningsEndsAfterTwentyOversAndCountersStartAgain() {
            bowlOvers(20, 1);

            assertThat(match.getStatus()).isEqualTo(MatchStatus.INNINGS_BREAK);
            assertThat(match.getCurrentScore().summary()).isEqualTo("India need 121 runs to win");
            assertThatThrownBy(() -> bowl(BUMRAH, 0)).isInstanceOf(MatchNotInPlayException.class);

            engine.beginSecondInnings(match);

            assertThat(match.getStatus()).isEqualTo(MatchStatus.LIVE);
            assertThat(innings().getTarget()).isEqualTo(121);
            assertThat(innings().getBattingTeamId()).isEqualTo("ind");
            assertThat(innings().getRuns()).isZero();
            assertThat(innings().getWickets()).isZero();
            assertThat(innings().getLegalBalls()).isZero();
            assertThat(innings().getExtras()).isEqualTo(Extras.NONE);
        }

        @Test
        void inningsEndsWithTheTenthWicketEvenInMidOver() {
            for (int i = 0; i < 9; i++) {
                String bowler = innings().isOverInProgress() ? innings().getBowlerId()
                        : engine.eligibleBowlers(match).getFirst().id();
                bowl(Delivery.wicket(bowler, Wicket.of(DismissalType.BOWLED, null)));
                assertThat(match.getStatus()).isEqualTo(MatchStatus.LIVE);
            }

            DeliveryResult last = bowl(Delivery.wicket(innings().getBowlerId(), Wicket.of(DismissalType.LBW, null)));

            assertThat(last.inningsFinished()).isTrue();
            assertThat(last.overFinished()).as("predictions for the short over are settled").isTrue();
            assertThat(innings().getWickets()).isEqualTo(10);
            assertThat(innings().getLegalBalls()).isEqualTo(10);
            assertThat(innings().getBatting()).hasSize(11);
            assertThat(match.getStatus()).isEqualTo(MatchStatus.INNINGS_BREAK);
        }

        @Test
        void chaseEndsAtOnceWhenTheTargetIsReached() {
            bowlOvers(20, 0);
            engine.beginSecondInnings(match);

            DeliveryResult winning = bowl(Delivery.runs("aus-9", 1));

            assertThat(winning.matchFinished()).isTrue();
            assertThat(match.getResult()).isEqualTo("India won by 10 wickets");
            assertThat(match.getCurrentScore().summary()).isEqualTo("India won by 10 wickets");
        }

        @Test
        void lowerSecondInningsLosesByRunsAndEqualScoresTie() {
            bowlOvers(20, 1);
            engine.beginSecondInnings(match);
            bowlOvers(19, 1);
            String bowler = engine.eligibleBowlers(match).getFirst().id();
            bowl(bowler, 1, 1, 1, 1, 1);
            assertThat(match.getCurrentScore().summary()).isEqualTo("India need 2 runs from 1 ball");

            bowl(bowler, 1);
            assertThat(match.getResult()).isEqualTo("Match tied");

            engine.begin(match, Toss.of(DemoMatch.INDIA, Decision.BOWL));
            assertThat(match.getCycle()).isEqualTo(2);
            assertThat(match.getRecentResults()).singleElement()
                    .satisfies(past -> assertThat(past.result()).isEqualTo("Match tied"));
            assertThat(innings().getBattingTeamId()).as("India chose to bowl").isEqualTo("aus");

            bowlOvers(20, 1);
            engine.beginSecondInnings(match);
            bowlOvers(20, 0);
            assertThat(match.getResult()).isEqualTo("Australia won by 120 runs");
        }

        @Test
        void requiredRateComesFromLegalBalls() {
            bowlOvers(20, 1);
            engine.beginSecondInnings(match);
            bowlOvers(10, 0);

            LiveScore score = match.getCurrentScore();
            assertThat(score.runsNeeded()).isEqualTo(121);
            assertThat(score.ballsRemaining()).isEqualTo(60);
            assertThat(score.requiredRunRate()).isEqualTo(12.1);
        }
    }

    @Nested
    class PredictableOvers {

        @Test
        void nextOverIsTheFirstOneWithoutADelivery() {
            assertThat(match.upcomingOver()).contains(new UpcomingOver(1, 0));

            bowl(Delivery.wide(BUMRAH, 0));

            assertThat(match.hasStarted(1, 0)).as("a wide starts the over").isTrue();
            assertThat(match.upcomingOver()).contains(new UpcomingOver(1, 1));
            assertThat(match.hasStarted(1, 1)).isFalse();
        }
    }

    @Test
    void sameDeliveriesAlwaysGiveTheSameState() {
        Match twin = DemoMatch.create(DemoMatch.ID);
        engine.begin(twin, Toss.of(DemoMatch.AUSTRALIA, Decision.BAT));
        for (Delivery delivery : new Delivery[] {Delivery.runs(BUMRAH, 1), Delivery.noBall(BUMRAH, 6),
                Delivery.runs(BUMRAH, 3), Delivery.wicket(BUMRAH, Wicket.of(DismissalType.CAUGHT, SINGH))}) {
            engine.apply(match, delivery);
            engine.apply(twin, delivery);
        }
        assertThat(twin.getCurrentScore()).isEqualTo(match.getCurrentScore());
        assertThat(twin.currentInnings().getBatting()).isEqualTo(innings().getBatting());
    }
}
