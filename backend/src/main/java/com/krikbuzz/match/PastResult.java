package com.krikbuzz.match;

import java.time.Instant;
import java.util.List;

/** Final scores of an earlier demo match. */
public record PastResult(int cycle, String result, List<Score> scores, Instant endedAt) {

    public record Score(String teamId, String shortName, int runs, int wickets, String overs) {
    }
}
