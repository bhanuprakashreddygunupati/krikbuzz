package com.krikbuzz.match;

import com.fasterxml.jackson.annotation.JsonProperty;

public record FallOfWicket(int wicket, String playerId, String name, int score, int legalBalls) {

    @JsonProperty
    public String overs() {
        return Overs.format(legalBalls);
    }
}
