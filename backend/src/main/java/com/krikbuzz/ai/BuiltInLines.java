package com.krikbuzz.ai;

import com.krikbuzz.ball.Ball;
import com.krikbuzz.match.BatterLine;
import com.krikbuzz.match.Delivery;
import com.krikbuzz.match.WicketFall;

/** Commentary written without a language model, from the stored ball alone. */
final class BuiltInLines {

    private BuiltInLines() {
    }

    /** @param striker the batter who faced the ball, after it */
    static String describe(Ball ball, BatterLine striker, String bowler, boolean inningsFinished) {
        String line = ball.wicket() != null
                ? wicket(ball, bowler)
                : runs(ball.delivery(), striker, bowler, (int) (ball.seq() % 3));
        String milestone = milestone(ball.delivery(), striker);
        if (milestone != null) {
            line += " " + milestone;
        }
        if (inningsFinished) {
            line += " That ends the innings on %d/%d.".formatted(ball.score().runs(), ball.score().wickets());
        }
        return line;
    }

    /** Set when this very ball took the batter to 50 or 100. */
    static String milestone(Delivery delivery, BatterLine striker) {
        int before = striker.runs() - delivery.batRuns();
        if (before < 100 && striker.runs() >= 100) {
            return "A century for %s, off %d balls!".formatted(striker.name(), striker.balls());
        }
        if (before < 50 && striker.runs() >= 50) {
            return "That is fifty for %s, off %d balls!".formatted(striker.name(), striker.balls());
        }
        return null;
    }

    private static String wicket(Ball ball, String bowler) {
        WicketFall wicket = ball.wicket();
        BatterLine out = wicket.batter();
        String farewell = "%s goes for %d off %d.".formatted(out.name(), out.runs(), out.balls());
        return switch (wicket.type()) {
            case BOWLED -> "Bowled him! %s gets through and %s".formatted(bowler, farewell);
            case CAUGHT -> bowler.equals(wicket.fielder())
                    ? "Caught and bowled! %s does it all himself. %s".formatted(bowler, farewell)
                    : "Taken! %s holds the catch off %s. %s".formatted(wicket.fielder(), bowler, farewell);
            case LBW -> "Trapped in front! %s wins the lbw appeal. %s".formatted(bowler, farewell);
            case STUMPED -> "Stumped! Sharp work from %s off %s. %s".formatted(wicket.fielder(), bowler, farewell);
            case HIT_WICKET -> "Hit wicket! An unlucky way to go. %s".formatted(farewell);
            case RUN_OUT -> wicket.fielder() == null
                    ? "Run out! %s".formatted(farewell)
                    : "Run out! %s does the damage in the field. %s".formatted(wicket.fielder(), farewell);
        };
    }

    private static String runs(Delivery delivery, BatterLine striker, String bowler, int variant) {
        String batter = striker.name();
        if (delivery.wides() > 0) {
            return delivery.wides() == 1
                    ? "Wide. %s strays off line and gives away an extra.".formatted(bowler)
                    : "%d wides! That one gets away from %s.".formatted(delivery.wides(), bowler);
        }
        if (delivery.noBalls() > 0) {
            return delivery.batRuns() == 0
                    ? "No ball from %s. The next one is a free hit.".formatted(bowler)
                    : "No ball, and %s takes %d off it. A free hit follows.".formatted(batter, delivery.batRuns());
        }
        if (delivery.byes() > 0) {
            return "Past the bat and past the keeper. They take %d in byes.".formatted(delivery.byes());
        }
        if (delivery.legByes() > 0) {
            return "Off the pads, and they collect %d in leg byes.".formatted(delivery.legByes());
        }
        return switch (delivery.batRuns()) {
            case 6 -> switch (variant) {
                case 0 -> "SIX! %s sends %s over the rope.".formatted(batter, bowler);
                case 1 -> "That is massive! %s launches it for six and moves to %d.".formatted(batter, striker.runs());
                default -> "All the way! Six more for %s off %s.".formatted(batter, bowler);
            };
            case 4 -> switch (variant) {
                case 0 -> "FOUR! %s finds the boundary off %s.".formatted(batter, bowler);
                case 1 -> "Beats the field and runs away for four. %s moves to %d.".formatted(batter, striker.runs());
                default -> "Four more! %s makes %s pay.".formatted(batter, bowler);
            };
            case 3 -> "Three runs! Excellent running between the wickets.";
            case 2 -> "Good running. %s comes back for the second.".formatted(batter);
            case 1 -> switch (variant) {
                case 0 -> "%s works it away for a single.".formatted(batter);
                case 1 -> "One run, and the strike changes hands.";
                default -> "Quick single. %s moves to %d.".formatted(batter, striker.runs());
            };
            case 0 -> switch (variant) {
                case 0 -> "Dot ball. %s wins that one.".formatted(bowler);
                case 1 -> "No run. %s stays on %d.".formatted(batter, striker.runs());
                default -> "%s keeps %s quiet.".formatted(bowler, batter);
            };
            default -> "%s adds %d.".formatted(batter, delivery.batRuns());
        };
    }
}
