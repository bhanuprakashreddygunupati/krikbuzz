package com.krikbuzz.simulator;

import com.krikbuzz.match.Delivery;
import com.krikbuzz.match.DeliveryType;
import com.krikbuzz.match.DismissalType;
import com.krikbuzz.match.Innings;
import com.krikbuzz.match.LiveScore;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchEngine;
import com.krikbuzz.match.Overs;
import com.krikbuzz.match.Player;
import com.krikbuzz.match.Player.BowlingStyle;
import com.krikbuzz.match.Review;
import com.krikbuzz.match.Team;
import com.krikbuzz.match.Wicket;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.ToDoubleFunction;
import java.util.random.RandomGenerator;
import org.springframework.stereotype.Component;

/**
 * Makes up believable T20 cricket. Chances depend on the phase of the innings, on who is batting and bowling, and on
 * how hard the chase is. A typical innings ends between 140 and 200.
 */
@Component
public class SimulatedDeliveries {

    private enum Phase { POWERPLAY, MIDDLE, DEATH }

    private static final Map<Integer, Double> RUNS_OFF_NO_BALL =
            new TreeMap<>(Map.of(0, 40.0, 1, 27.0, 2, 5.0, 4, 17.0, 6, 11.0));

    private final MatchEngine engine;
    private final RandomGenerator random;

    public SimulatedDeliveries(MatchEngine engine, RandomGenerator random) {
        this.engine = engine;
        this.random = random;
    }

    public Delivery next(Match match, Outcome requested) {
        Innings innings = match.currentInnings();
        Team fielding = match.team(innings.getBowlingTeamId());
        Phase phase = phaseOf(match, innings);
        Player bowler = innings.isOverInProgress()
                ? fielding.player(innings.getBowlerId())
                : chooseBowler(match, innings, phase);
        if (requested == Outcome.REVIEW_WON || requested == Outcome.REVIEW_LOST) {
            return reviewedDelivery(innings, bowler.id(), requested);
        }
        Player striker = match.team(innings.getBattingTeamId()).player(innings.getStrikerId());
        Outcome outcome = requested == Outcome.RANDOM
                ? pick(chances(match, innings, phase, striker, bowler))
                : requested;
        Delivery delivery = deliver(outcome, bowler, fielding, innings.isFreeHit());
        return requested == Outcome.RANDOM ? reviewed(innings, delivery) : delivery;
    }

    /**
     * A review the admin asked for: the batting side reviews an out decision. Won, and the wicket is taken back and
     * the ball is a dot; lost, and the umpire's call stands and the wicket stays.
     */
    Delivery reviewedDelivery(Innings innings, String bowlerId, Outcome requested) {
        String batting = innings.getBattingTeamId();
        if (requested == Outcome.REVIEW_WON) {
            return Delivery.runs(bowlerId, 0).withReview(new Review(batting, true, true));
        }
        return Delivery.wicket(bowlerId, new Wicket(DismissalType.LBW, null, true))
                .withReview(new Review(batting, false, true));
    }

    /**
     * The third umpire joins the random ball. The batting side reviews a wicket; the fielding side reviews a close
     * not-out. A review that is won changes the call before the ball is scored, so the engine never takes anything
     * back and the delivery stays a plain, replayable fact.
     */
    Delivery reviewed(Innings innings, Delivery delivery) {
        if (!delivery.isLegal()) {
            return delivery;
        }
        String batting = innings.getBattingTeamId();
        String fielding = innings.getBowlingTeamId();
        if (delivery.wicket() != null) {
            if (!chance(0.35)) {
                return delivery;
            }
            return chance(0.28)
                    ? Delivery.runs(delivery.bowlerId(), 0).withReview(new Review(batting, true, true))
                    : delivery.withReview(new Review(batting, false, true));
        }
        if (!delivery.isBoundary() && chance(0.025)) {
            return chance(0.3)
                    ? Delivery.wicket(delivery.bowlerId(), new Wicket(DismissalType.LBW, null, true))
                            .withReview(new Review(fielding, true, false))
                    : delivery.withReview(new Review(fielding, false, false));
        }
        return delivery;
    }

    private Delivery deliver(Outcome outcome, Player bowler, Team fielding, boolean freeHit) {
        String bowlerId = bowler.id();
        return switch (outcome) {
            case DOT, RANDOM -> Delivery.runs(bowlerId, 0);
            case ONE -> Delivery.runs(bowlerId, 1);
            case TWO -> Delivery.runs(bowlerId, 2);
            case THREE -> Delivery.runs(bowlerId, 3);
            case FOUR -> Delivery.runs(bowlerId, 4);
            case SIX -> Delivery.runs(bowlerId, 6);
            case BYE -> Delivery.byes(bowlerId, chance(0.25) ? 4 : 1);
            case LEG_BYE -> Delivery.legByes(bowlerId, chance(0.15) ? 4 : 1);
            case WIDE -> Delivery.wide(bowlerId, chance(0.06) ? 4 : chance(0.06) ? 1 : 0);
            case NO_BALL -> Delivery.noBall(bowlerId, pick(RUNS_OFF_NO_BALL));
            case WICKET -> wicket(bowler, fielding, freeHit);
            // Handled in next() before deliver() is ever called with them.
            case REVIEW_WON, REVIEW_LOST -> Delivery.runs(bowlerId, 0);
        };
    }

    private Delivery wicket(Player bowler, Team fielding, boolean freeHit) {
        Map<DismissalType, Double> ways = new EnumMap<>(DismissalType.class);
        ways.put(DismissalType.CAUGHT, 60.0);
        ways.put(DismissalType.BOWLED, 18.0);
        ways.put(DismissalType.LBW, bowler.style() == BowlingStyle.SPIN ? 12.0 : 8.0);
        ways.put(DismissalType.STUMPED, bowler.style() == BowlingStyle.SPIN ? 7.0 : 0.0);
        ways.put(DismissalType.HIT_WICKET, 0.5);
        ways.put(DismissalType.RUN_OUT, 7.0);
        ways.replaceAll((type, weight) -> type.possibleOn(DeliveryType.LEGAL, freeHit) ? weight : 0.0);

        DismissalType type = pick(ways);
        return switch (type) {
            case BOWLED, LBW, HIT_WICKET -> Delivery.wicket(bowler.id(), Wicket.of(type, null));
            case STUMPED -> Delivery.wicket(bowler.id(), Wicket.of(type, fielding.keeper().id()));
            case CAUGHT -> Delivery.wicket(bowler.id(), Wicket.of(type, catcher(bowler, fielding).id()));
            case RUN_OUT -> new Delivery(bowler.id(), DeliveryType.LEGAL, chance(0.3) ? 1 : 0, 0, 0, 0,
                    Wicket.runOut(anyOf(fielding.players()).id(), chance(0.5)));
        };
    }

    private Player catcher(Player bowler, Team fielding) {
        if (chance(0.06)) {
            return bowler;
        }
        if (chance(0.2)) {
            return fielding.keeper();
        }
        return anyOf(fielding.players().stream().filter(player -> !player.id().equals(bowler.id())).toList());
    }

    private Map<Outcome, Double> chances(Match match, Innings innings, Phase phase, Player striker, Player bowler) {
        Map<Outcome, Double> chances = switch (phase) {
            case POWERPLAY -> table(41, 29, 5, 0.5, 15.5, 4.5, 4.0);
            case MIDDLE -> table(31, 42, 7.5, 0.5, 9, 5.5, 4.2);
            case DEATH -> table(25, 35, 9, 0.5, 12.5, 10.5, 7.0);
        };
        // Zero when batter and bowler are evenly matched; about -0.8 for a number eleven against a strike bowler.
        double edge = (striker.batting() - bowler.bowling()) / 10.0;
        double intent = intent(match.getCurrentScore(), innings.isFreeHit());
        chances.computeIfPresent(Outcome.FOUR, (outcome, weight) -> weight * (1 + 0.6 * edge) * intent);
        chances.computeIfPresent(Outcome.SIX, (outcome, weight) -> weight * (1 + 0.8 * edge) * intent);
        chances.computeIfPresent(Outcome.DOT, (outcome, weight) -> weight * (1 - 0.4 * edge) / intent);
        chances.computeIfPresent(Outcome.WICKET, (outcome, weight) ->
                innings.isFreeHit() ? 0.8 : weight * (1 - 0.9 * edge) * intent);
        return chances;
    }

    private static Map<Outcome, Double> table(double dot, double one, double two, double three, double four,
            double six, double wicket) {
        Map<Outcome, Double> table = new EnumMap<>(Outcome.class);
        table.put(Outcome.DOT, dot);
        table.put(Outcome.ONE, one);
        table.put(Outcome.TWO, two);
        table.put(Outcome.THREE, three);
        table.put(Outcome.FOUR, four);
        table.put(Outcome.SIX, six);
        table.put(Outcome.WICKET, wicket);
        table.put(Outcome.WIDE, 3.8);
        table.put(Outcome.NO_BALL, 0.5);
        table.put(Outcome.BYE, 0.4);
        table.put(Outcome.LEG_BYE, 1.2);
        return table;
    }

    /** Above 1 the batters take risks, below 1 they play safe. */
    private static double intent(LiveScore score, boolean freeHit) {
        if (freeHit) {
            return 1.5;
        }
        if (score.requiredRunRate() == null) {
            return 1;
        }
        return Math.clamp(0.7 + score.requiredRunRate() * 0.035, 0.8, 1.35);
    }

    private Player chooseBowler(Match match, Innings innings, Phase phase) {
        int maxBalls = match.maxOversPerBowler() * Overs.BALLS_PER_OVER;
        return pick(engine.eligibleBowlers(match), bowler -> {
            int bowled = innings.bowlerLine(bowler.id()).map(line -> line.balls()).orElse(0);
            boolean suitsPhase = (bowler.style() == BowlingStyle.SPIN) == (phase == Phase.MIDDLE);
            return Math.pow(bowler.bowling(), 2) * (maxBalls - bowled) * (suitsPhase ? 2.5 : 1);
        });
    }

    private static Phase phaseOf(Match match, Innings innings) {
        double played = (double) innings.getLegalBalls() / match.ballsPerInnings();
        if (played < 0.3) {
            return Phase.POWERPLAY;
        }
        return played < 0.75 ? Phase.MIDDLE : Phase.DEATH;
    }

    private boolean chance(double probability) {
        return random.nextDouble() < probability;
    }

    private Player anyOf(List<Player> players) {
        return players.get(random.nextInt(players.size()));
    }

    private <T> T pick(Map<T, Double> weights) {
        return pick(List.copyOf(weights.keySet()), weights::get);
    }

    private <T> T pick(List<T> options, ToDoubleFunction<T> weight) {
        double total = options.stream().mapToDouble(weight).sum();
        double remaining = random.nextDouble() * total;
        for (T option : options) {
            remaining -= weight.applyAsDouble(option);
            if (remaining < 0) {
                return option;
            }
        }
        return options.getLast();
    }
}
