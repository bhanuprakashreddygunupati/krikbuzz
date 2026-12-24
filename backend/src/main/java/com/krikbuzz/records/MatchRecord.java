package com.krikbuzz.records;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * The full record of one finished game, kept for the fans who want to study it: the scorecards in full, the whole
 * commentary, the names of the day, and the conditions it was played in — so the analysis of who struggles against
 * whom, and on what pitch, has something solid to stand on.
 */
@Document("match_records")
public record MatchRecord(
        @Id String id,
        String matchId,
        int cycle,
        String title,
        String format,
        String venue,
        Instant endedAt,
        String result,
        String tossText,
        List<TeamRef> teams,
        List<InningsCard> innings,
        String manOfTheMatch,
        String manOfTheSeries,
        String pitch,
        String weather,
        List<CommentaryLine> commentary,
        List<Matchup> matchups) {

    /** One side of the record. */
    public record TeamRef(String id, String name, String shortName) {
    }

    /** One innings, as it reads on a scorecard. */
    public record InningsCard(
            int number,
            String battingTeamId,
            String battingTeam,
            String bowlingTeamId,
            String bowlingTeam,
            int runs,
            int wickets,
            String overs,
            List<BattingRow> batting,
            List<BowlingRow> bowling) {
    }

    public record BattingRow(String playerId, String name, String dismissal, int runs, int balls, int fours, int sixes,
            boolean out) {
    }

    public record BowlingRow(String playerId, String name, String overs, int maidens, int runs, int wickets,
            double economy) {
    }

    /** One line of the ball-by-ball story, with the innings it belongs to. */
    public record CommentaryLine(int innings, int over, int ball, String text) {
    }

    /** How one batter fared against one bowler in this game. */
    public record Matchup(String batterId, String batter, String bowlerId, String bowler, int balls, int runs, int fours,
            int sixes, int dismissals) {
    }
}
