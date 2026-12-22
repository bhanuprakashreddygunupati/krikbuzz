package com.krikbuzz.match;

public record Toss(String winnerId, Decision decision, String text) {

    public enum Decision { BAT, BOWL }

    public static Toss of(Team winner, Decision decision) {
        return new Toss(winner.id(), decision,
                "%s won the toss and chose to %s".formatted(winner.name(), decision.name().toLowerCase()));
    }
}
