package com.krikbuzz.match;

/**
 * A decision review. {@code teamId} asked for the umpire's call to be looked at; {@code won} says whether the decision
 * was overturned in their favour; {@code originalOut} remembers what the umpire had decided on the field.
 */
public record Review(String teamId, boolean won, boolean originalOut) {

    /** A sentence for the ball-by-ball text. */
    public String text() {
        if (won && originalOut) {
            return "The batting side review it \u2014 and it is overturned, not out!";
        }
        if (won) {
            return "The fielding side review it \u2014 and the decision is overturned, out!";
        }
        return originalOut
                ? "The batting side review it \u2014 the decision stands, out."
                : "The fielding side review it \u2014 the decision stands, not out.";
    }
}
