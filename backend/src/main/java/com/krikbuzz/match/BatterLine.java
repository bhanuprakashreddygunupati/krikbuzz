package com.krikbuzz.match;

import com.fasterxml.jackson.annotation.JsonProperty;

/** One row of the batting card. */
public record BatterLine(
        String playerId,
        String name,
        int position,
        int runs,
        int balls,
        int fours,
        int sixes,
        boolean out,
        String dismissal) {

    public static BatterLine arriving(Player player, int position) {
        return new BatterLine(player.id(), player.name(), position, 0, 0, 0, 0, false, "not out");
    }

    BatterLine facing(int runsOffBat) {
        return new BatterLine(playerId, name, position, runs + runsOffBat, balls + 1,
                fours + (runsOffBat == 4 ? 1 : 0), sixes + (runsOffBat == 6 ? 1 : 0), out, dismissal);
    }

    BatterLine dismissed(String how) {
        return new BatterLine(playerId, name, position, runs, balls, fours, sixes, true, how);
    }

    @JsonProperty
    public double strikeRate() {
        return balls == 0 ? 0 : Math.round(runs * 10_000.0 / balls) / 100.0;
    }
}
