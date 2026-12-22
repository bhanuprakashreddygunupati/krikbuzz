package com.krikbuzz.match;

import com.fasterxml.jackson.annotation.JsonIgnore;

/**
 * A member of the playing XI.
 *
 * @param name    the way it is written on the scorecard, such as "V Kohli"
 * @param batting batting skill from 1 (tail-ender) to 10
 * @param bowling bowling skill from 1 to 10, or 0 for someone who does not bowl
 */
public record Player(
        String id,
        String name,
        String fullName,
        PlayerRole role,
        BowlingStyle style,
        @JsonIgnore int batting,
        @JsonIgnore int bowling) {

    public enum BowlingStyle { NONE, PACE, SPIN }

    public boolean bowls() {
        return style != BowlingStyle.NONE;
    }

    /** "M Starc" becomes "Starc", the way scorecards write dismissals. */
    public String surname() {
        return name.substring(name.indexOf(' ') + 1);
    }
}
