package com.krikbuzz.match;

/**
 * A dismissal as it happened on the field.
 *
 * @param fielderId      catcher, stumper or thrower; null when no fielder was involved
 * @param atStrikersEnd  which wicket was broken. It only matters for a run out, where it decides who is out and
 *                       which end the new batter goes to
 */
public record Wicket(DismissalType type, String fielderId, boolean atStrikersEnd) {

    public static Wicket of(DismissalType type, String fielderId) {
        return new Wicket(type, fielderId, true);
    }

    public static Wicket runOut(String fielderId, boolean atStrikersEnd) {
        return new Wicket(DismissalType.RUN_OUT, fielderId, atStrikersEnd);
    }
}
