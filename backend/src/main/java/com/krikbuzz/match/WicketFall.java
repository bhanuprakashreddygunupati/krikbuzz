package com.krikbuzz.match;

/**
 * A dismissal as it is written on the scorecard.
 *
 * @param partnership the stand that this wicket ended
 */
public record WicketFall(DismissalType type, BatterLine batter, String fielder, FallOfWicket fall,
        Partnership partnership) {
}
