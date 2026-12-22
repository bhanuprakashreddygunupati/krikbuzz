package com.krikbuzz.match;

/**
 * Overs are always stored as a count of legal balls. "17.2" means 17 overs and two balls, so it must never be
 * treated as the decimal number 17.2.
 */
public final class Overs {

    public static final int BALLS_PER_OVER = 6;

    private Overs() {
    }

    /** 104 legal balls become "17.2"; 120 become "20". */
    public static String format(int legalBalls) {
        int overs = legalBalls / BALLS_PER_OVER;
        int balls = legalBalls % BALLS_PER_OVER;
        return balls == 0 ? Integer.toString(overs) : overs + "." + balls;
    }

    /** Runs per over, rounded to two decimals. */
    public static double rate(int runs, int legalBalls) {
        if (legalBalls <= 0) {
            return 0;
        }
        return Math.round(runs * (double) BALLS_PER_OVER * 100 / legalBalls) / 100.0;
    }
}
