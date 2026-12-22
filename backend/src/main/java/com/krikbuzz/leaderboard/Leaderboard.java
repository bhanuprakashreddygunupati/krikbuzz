package com.krikbuzz.leaderboard;

import java.util.List;

/** @param me the caller's own row, or null when not signed in or without predictions */
public record Leaderboard(List<Entry> leaderboard, Entry me) {

    /** @param correct number of overs called exactly right */
    public record Entry(int rank, String userId, String name, int points, int correct, int predictions) {
    }
}
