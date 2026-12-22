package com.krikbuzz.match;

import java.util.List;

/** A side, with its players listed in batting order. */
public record Team(String id, String name, String shortName, List<Player> players) {

    public Player player(String playerId) {
        return players.stream()
                .filter(player -> player.id().equals(playerId))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(playerId + " is not in the " + name + " XI"));
    }

    public Player keeper() {
        return players.stream()
                .filter(player -> player.role() == PlayerRole.KEEPER)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException(name + " have no wicketkeeper"));
    }
}
