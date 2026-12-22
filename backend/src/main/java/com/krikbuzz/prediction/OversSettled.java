package com.krikbuzz.prediction;

import java.util.List;

/** Raised after predictions have been scored. */
public record OversSettled(String matchId, List<SettledOver> overs) {

    public record SettledOver(int cycle, int innings, int over, int runs) {
    }
}
