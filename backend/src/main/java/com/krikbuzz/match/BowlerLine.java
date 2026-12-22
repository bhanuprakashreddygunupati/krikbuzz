package com.krikbuzz.match;

import com.fasterxml.jackson.annotation.JsonProperty;

/** One row of the bowling card. {@code balls} counts legal deliveries only. */
public record BowlerLine(
        String playerId,
        String name,
        int balls,
        int maidens,
        int runs,
        int wickets,
        int wides,
        int noBalls) {

    static BowlerLine starting(Player player) {
        return new BowlerLine(player.id(), player.name(), 0, 0, 0, 0, 0, 0);
    }

    BowlerLine bowling(Delivery delivery) {
        return new BowlerLine(playerId, name,
                balls + (delivery.isLegal() ? 1 : 0),
                maidens,
                runs + delivery.runsConceded(),
                wickets + (delivery.wicket() != null && delivery.wicket().type().creditedToBowler() ? 1 : 0),
                wides + delivery.wides(),
                noBalls + delivery.noBalls());
    }

    BowlerLine withMaiden() {
        return new BowlerLine(playerId, name, balls, maidens + 1, runs, wickets, wides, noBalls);
    }

    @JsonProperty
    public String overs() {
        return Overs.format(balls);
    }

    @JsonProperty
    public double economy() {
        return Overs.rate(runs, balls);
    }
}
