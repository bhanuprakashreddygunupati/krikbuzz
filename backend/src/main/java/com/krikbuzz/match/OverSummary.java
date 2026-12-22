package com.krikbuzz.match;

import java.util.ArrayList;
import java.util.List;

/**
 * What happened in one over.
 *
 * @param over       zero-based, matching the number before the dot in "17.3"
 * @param runs       everything the batting side scored in the over, extras included
 * @param conceded   the part charged to the bowler, which decides whether the over is a maiden
 * @param score      innings total after the latest ball of the over
 * @param finished   true after six legal balls, or when the innings ends part-way through the over
 */
public record OverSummary(
        int over,
        String bowlerId,
        String bowler,
        int runs,
        int wickets,
        int conceded,
        int score,
        int wicketsDown,
        List<String> deliveries,
        boolean finished) {

    static OverSummary starting(int over, Player bowler, int score, int wicketsDown) {
        return new OverSummary(over, bowler.id(), bowler.name(), 0, 0, 0, score, wicketsDown, List.of(), false);
    }

    OverSummary plus(Delivery delivery) {
        int wicketFell = delivery.wicket() == null ? 0 : 1;
        List<String> labels = new ArrayList<>(deliveries);
        labels.add(delivery.label());
        return new OverSummary(over, bowlerId, bowler, runs + delivery.totalRuns(), wickets + wicketFell,
                conceded + delivery.runsConceded(), score + delivery.totalRuns(), wicketsDown + wicketFell,
                List.copyOf(labels), finished);
    }

    OverSummary finish() {
        return new OverSummary(over, bowlerId, bowler, runs, wickets, conceded, score, wicketsDown, deliveries, true);
    }
}
