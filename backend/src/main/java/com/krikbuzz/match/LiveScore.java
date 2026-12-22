package com.krikbuzz.match;

/**
 * The scoreboard after a ball. Every figure is a total and never a delta, so a client can apply it twice, or skip
 * straight to the latest one, and still show the right score.
 *
 * @param summary one-line match situation, such as "India need 17 runs from 16 balls"
 */
public record LiveScore(
        int innings,
        MatchStatus status,
        String battingTeamId,
        String bowlingTeamId,
        int runs,
        int wickets,
        int legalBalls,
        String overs,
        double runRate,
        Integer target,
        Integer runsNeeded,
        Integer ballsRemaining,
        Double requiredRunRate,
        BatterLine striker,
        BatterLine nonStriker,
        BowlerLine bowler,
        Partnership partnership,
        Extras extras,
        OverSummary currentOver,
        boolean freeHit,
        String summary) {
}
