package com.krikbuzz.match;

/**
 * The raw facts of one ball, before it is scored. It holds everything the engine needs, so applying the same
 * delivery to the same match state always gives the same result. Crash recovery depends on that.
 *
 * @param batRuns  runs off the bat; 4 and 6 are boundaries
 * @param byes     runs taken without the bat or body touching the ball
 * @param legByes  runs taken off the batter's body
 * @param wideRuns runs completed on a wide, on top of the one-run penalty
 */
public record Delivery(
        String bowlerId,
        DeliveryType type,
        int batRuns,
        int byes,
        int legByes,
        int wideRuns,
        Wicket wicket,
        Review review) {

    /** Without a review, which is every ball until someone asks for one. */
    public Delivery(String bowlerId, DeliveryType type, int batRuns, int byes, int legByes, int wideRuns, Wicket wicket) {
        this(bowlerId, type, batRuns, byes, legByes, wideRuns, wicket, null);
    }

    /** The same delivery after a review; the review never changes how it is scored. */
    public Delivery withReview(Review review) {
        return new Delivery(bowlerId, type, batRuns, byes, legByes, wideRuns, wicket, review);
    }

    public Delivery {
        if (batRuns < 0 || batRuns > 6 || byes < 0 || legByes < 0 || wideRuns < 0) {
            throw new IllegalArgumentException("Runs are out of range");
        }
        if (type == DeliveryType.WIDE && (batRuns > 0 || byes > 0 || legByes > 0)) {
            throw new IllegalArgumentException("Every run on a wide is scored as a wide");
        }
        if (type != DeliveryType.WIDE && wideRuns > 0) {
            throw new IllegalArgumentException("Only a wide can add wide runs");
        }
        if ((batRuns > 0 ? 1 : 0) + (byes > 0 ? 1 : 0) + (legByes > 0 ? 1 : 0) > 1) {
            throw new IllegalArgumentException("Runs come off the bat, as byes or as leg byes, never a mixture");
        }
        if (wicket != null && wicket.type() != DismissalType.RUN_OUT && batRuns + byes + legByes + wideRuns > 0) {
            throw new IllegalArgumentException("Only a run out can add completed runs to a wicket");
        }
        if (wicket != null && (batRuns == 4 || batRuns == 6)) {
            throw new IllegalArgumentException("The ball is dead once it reaches the boundary");
        }
    }

    public static Delivery runs(String bowlerId, int batRuns) {
        return new Delivery(bowlerId, DeliveryType.LEGAL, batRuns, 0, 0, 0, null);
    }

    public static Delivery byes(String bowlerId, int byes) {
        return new Delivery(bowlerId, DeliveryType.LEGAL, 0, byes, 0, 0, null);
    }

    public static Delivery legByes(String bowlerId, int legByes) {
        return new Delivery(bowlerId, DeliveryType.LEGAL, 0, 0, legByes, 0, null);
    }

    public static Delivery wide(String bowlerId, int extraRuns) {
        return new Delivery(bowlerId, DeliveryType.WIDE, 0, 0, 0, extraRuns, null);
    }

    public static Delivery noBall(String bowlerId, int batRuns) {
        return new Delivery(bowlerId, DeliveryType.NO_BALL, batRuns, 0, 0, 0, null);
    }

    public static Delivery wicket(String bowlerId, Wicket wicket) {
        return new Delivery(bowlerId, DeliveryType.LEGAL, 0, 0, 0, 0, wicket);
    }

    public boolean isLegal() {
        return type == DeliveryType.LEGAL;
    }

    /** A wide is not a ball faced. A no-ball is. */
    public boolean isFaced() {
        return type != DeliveryType.WIDE;
    }

    public boolean isBoundary() {
        return batRuns == 4 || batRuns == 6;
    }

    public int wides() {
        return type == DeliveryType.WIDE ? 1 + wideRuns : 0;
    }

    public int noBalls() {
        return type == DeliveryType.NO_BALL ? 1 : 0;
    }

    public int extraRuns() {
        return wides() + noBalls() + byes + legByes;
    }

    public int totalRuns() {
        return batRuns + extraRuns();
    }

    /** Byes and leg byes are not the bowler's fault, so they are left out of the bowling figures. */
    public int runsConceded() {
        return batRuns + wides() + noBalls();
    }

    /** Runs the batters physically ran. An odd number leaves them at opposite ends. */
    public int completedRuns() {
        return ran(batRuns) + ran(byes) + ran(legByes) + ran(wideRuns);
    }

    private static int ran(int runs) {
        return runs == 4 || runs == 6 ? 0 : runs;
    }

    /** Short scoreboard token such as "4", "W", "2wd" or "nb+1". */
    public String label() {
        String runs = switch (type) {
            case WIDE -> wides() == 1 ? "wd" : wides() + "wd";
            case NO_BALL -> batRuns + byes + legByes == 0 ? "nb" : "nb+" + (batRuns + byes + legByes);
            case LEGAL -> {
                if (byes > 0) {
                    yield byes + "b";
                }
                yield legByes > 0 ? legByes + "lb" : Integer.toString(batRuns);
            }
        };
        if (wicket == null) {
            return runs;
        }
        return "0".equals(runs) ? "W" : "W+" + runs;
    }
}
