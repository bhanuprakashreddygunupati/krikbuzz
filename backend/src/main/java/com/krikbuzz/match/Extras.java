package com.krikbuzz.match;

import com.fasterxml.jackson.annotation.JsonProperty;

public record Extras(int wides, int noBalls, int byes, int legByes) {

    public static final Extras NONE = new Extras(0, 0, 0, 0);

    Extras plus(Delivery delivery) {
        return new Extras(wides + delivery.wides(), noBalls + delivery.noBalls(),
                byes + delivery.byes(), legByes + delivery.legByes());
    }

    @JsonProperty
    public int total() {
        return wides + noBalls + byes + legByes;
    }
}
