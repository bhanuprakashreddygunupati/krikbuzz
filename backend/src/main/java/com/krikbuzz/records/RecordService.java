package com.krikbuzz.records;

import com.krikbuzz.common.ApiException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * The records as the fans read them: the list of every game in the books, one game in full, the analysis a student
 * of the game wants, and answers to plain questions about any of it — the record's own little assistant, grounded
 * in nothing but what actually happened.
 */
@Service
public class RecordService {

    /** One line of the records list. */
    public record Summary(
            String id,
            int cycle,
            String title,
            String format,
            String venue,
            Instant endedAt,
            String result,
            String manOfTheMatch,
            String manOfTheSeries,
            String pitch,
            String weather,
            List<TeamLine> teams) {

        public record TeamLine(String id, String name, String shortName, Integer runs, Integer wickets, String overs) {
        }
    }

    /** The analysis corner: the conditions, every batter-bowler duel, and what they add up to. */
    public record Analysis(String recordId, String pitch, String weather, List<MatchRecord.Matchup> matchups,
            List<String> insights) {
    }

    /** An answer from the record itself, with the facts it was drawn from. */
    public record Answer(String question, String answer, String source, List<String> facts) {
    }

    private final MatchRecordRepository records;

    public RecordService(MatchRecordRepository records) {
        this.records = records;
    }

    public List<Summary> list(String matchId) {
        return records.findByMatchIdOrderByEndedAtDesc(matchId).stream().map(RecordService::summary).toList();
    }

    public MatchRecord full(String matchId, String recordId) {
        MatchRecord record = records.findById(recordId)
                .filter(found -> found.matchId().equals(matchId))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RECORD_NOT_FOUND",
                        "There is no match record with id " + recordId + " for match " + matchId));
        return record;
    }

    public Analysis analysis(String matchId, String recordId) {
        MatchRecord record = full(matchId, recordId);
        return new Analysis(record.id(), record.pitch(), record.weather(), record.matchups(), insights(record));
    }

    public Answer ask(String matchId, String recordId, String question) {
        MatchRecord record = full(matchId, recordId);
        String q = question.toLowerCase(Locale.ROOT);
        List<String> facts = facts(record);

        if (q.contains("man of the match") || q.contains("player of the match")) {
            return answer(question, "The player of the match was " + record.manOfTheMatch() + ".", facts);
        }
        if (q.contains("man of the series") || q.contains("player of the series")) {
            return answer(question, "The player of the series was " + record.manOfTheSeries() + ".", facts);
        }
        if (q.contains("commentary") || q.contains("over ")) {
            return answer(question, commentaryAnswer(record, q), facts);
        }
        if (mentionsTrouble(q)) {
            return answer(question, troubleAnswer(record, q), facts);
        }
        if (q.contains("most wicket") || q.contains("best bowler") || q.contains("wicket taker")) {
            return answer(question, bestBowlers(record), facts);
        }
        if (q.contains("highest") || q.contains("top scorer") || q.contains("most runs") || q.contains("top score")) {
            return answer(question, topScorers(record), facts);
        }
        if (q.contains("won") || q.contains("result")) {
            return answer(question, record.result() + ".", facts);
        }
        if (q.contains("weather") || q.contains("condition")) {
            return answer(question, "The conditions were: " + record.weather() + ".", facts);
        }
        if (q.contains("pitch")) {
            return answer(question, "The pitch report read: " + record.pitch() + ". "
                    + Conditions.pitchKnowledge(record.pitch()), facts);
        }
        if (q.contains("score")) {
            return answer(question, record.result() + ". " + topScorers(record), facts);
        }
        return answer(question, "This record holds " + record.result() + ". The player of the match was "
                + record.manOfTheMatch() + " and the pitch was " + record.pitch()
                + ". Ask about the top scorers, the best bowlers, the pitch, the weather, the commentary — or which "
                + "bowler gave a batter the most trouble.", facts);
    }

    private static Answer answer(String question, String answer, List<String> facts) {
        return new Answer(question, answer, "RECORD", facts);
    }

    private static boolean mentionsTrouble(String q) {
        if (q.contains("trouble") || q.contains("struggle") || q.contains("dismiss") || q.contains("weakness")
                || q.contains("facing")) {
            return true;
        }
        // "out" only as a word of its own — "about" must not count.
        return List.of(q.split("\\W+")).contains("out");
    }

    /** Which bowler has the wood on a batter — the question the students of the game keep asking. */
    private static String troubleAnswer(MatchRecord record, String q) {
        List<MatchRecord.Matchup> named = record.matchups().stream()
                .filter(row -> q.contains(row.batter().toLowerCase(Locale.ROOT))
                        || q.contains(surname(row.batter()).toLowerCase(Locale.ROOT)))
                .toList();
        List<MatchRecord.Matchup> pool = named.isEmpty() ? record.matchups() : named;
        List<MatchRecord.Matchup> worst = pool.stream()
                .filter(row -> row.dismissals() > 0 || row.runs() < row.balls())
                .sorted(Comparator.comparingInt((MatchRecord.Matchup row) -> row.dismissals()).reversed()
                        .thenComparingInt(row -> row.runs()))
                .limit(3)
                .toList();
        if (worst.isEmpty()) {
            return "No batter in this record was pinned down by a single bowler — it was played fairly straight.";
        }
        StringBuilder text = new StringBuilder("In this game — " + record.pitch() + "; " + record.weather() + ":");
        for (MatchRecord.Matchup row : worst) {
            text.append(" ").append(row.batter()).append(" made ").append(row.runs()).append(" off ")
                    .append(row.balls()).append(" balls against ").append(row.bowler());
            if (row.dismissals() > 0) {
                text.append(" and was dismissed ").append(row.dismissals()).append(" time")
                        .append(row.dismissals() == 1 ? "" : "s");
            }
            text.append(";");
        }
        text.setLength(text.length() - 1);
        return text.append(".").toString();
    }

    private static String commentaryAnswer(MatchRecord record, String q) {
        String overNumber = q.replaceAll("\\D+", " ").trim();
        if (!overNumber.isEmpty()) {
            int over = Integer.parseInt(overNumber.split("\\s+")[0]);
            List<String> lines = record.commentary().stream()
                    .filter(line -> line.over() == over)
                    .map(RecordService::asText)
                    .toList();
            if (!lines.isEmpty()) {
                return "Over " + over + ": " + String.join(" | ", lines);
            }
            return "There is no over " + over + " in this match's commentary.";
        }
        List<String> tail = record.commentary().stream()
                .skip(Math.max(0, record.commentary().size() - 3))
                .map(RecordService::asText)
                .toList();
        return "The last of it: " + String.join(" | ", tail);
    }

    private static String asText(MatchRecord.CommentaryLine line) {
        return (line.innings() == 1 ? "1st innings, " : "2nd innings, ") + line.over() + "." + line.ball() + " "
                + line.text();
    }

    private static String topScorers(MatchRecord record) {
        List<String> parts = new ArrayList<>();
        for (MatchRecord.InningsCard card : record.innings()) {
            card.batting().stream().max(Comparator.comparingInt(MatchRecord.BattingRow::runs))
                    .ifPresent(row -> parts.add(card.battingTeam() + ": " + row.name() + " " + row.runs() + " ("
                            + row.balls() + ")"));
        }
        return "The top scorers — " + String.join("; ", parts) + ".";
    }

    private static String bestBowlers(MatchRecord record) {
        List<String> parts = new ArrayList<>();
        for (MatchRecord.InningsCard card : record.innings()) {
            card.bowling().stream()
                    .max(Comparator.comparingInt(MatchRecord.BowlingRow::wickets)
                            .thenComparingInt(row -> -row.runs()))
                    .ifPresent(row -> parts.add(card.bowlingTeam() + ": " + row.name() + " " + row.wickets() + "/"
                            + row.runs()));
        }
        return "The best bowling — " + String.join("; ", parts) + ".";
    }

    private static List<String> facts(MatchRecord record) {
        List<String> facts = new ArrayList<>();
        facts.add("Result: " + record.result());
        record.innings().forEach(card -> facts.add(card.battingTeam() + " " + card.runs() + "/" + card.wickets()
                + " (" + card.overs() + " overs)"));
        facts.add("Player of the match: " + record.manOfTheMatch());
        facts.add("Player of the series: " + record.manOfTheSeries());
        facts.add("Pitch: " + record.pitch());
        facts.add("Weather: " + record.weather());
        return facts;
    }

    /** The reading of the game the analysts come for. */
    private static List<String> insights(MatchRecord record) {
        List<String> insights = new ArrayList<>();
        insights.add("Conditions: " + record.weather() + ". Pitch: " + record.pitch() + ".");
        insights.add(Conditions.pitchKnowledge(record.pitch()));
        record.matchups().stream()
                .filter(row -> row.dismissals() > 0)
                .limit(3)
                .forEach(row -> insights.add(row.batter() + " fell to " + row.bowler() + " "
                        + row.dismissals() + (row.dismissals() == 1 ? " time" : " times")
                        + " — " + row.bowler() + " has been the answer on this pitch."));
        record.innings().forEach(card -> {
            Optional<MatchRecord.BattingRow> top = card.batting().stream()
                    .max(Comparator.comparingInt(MatchRecord.BattingRow::runs));
            top.ifPresent(row -> insights.add(card.battingTeam() + " leaned on " + row.name() + " ("
                    + row.runs() + " off " + row.balls() + ")."));
        });
        if (record.manOfTheMatch() != null) {
            insights.add("Player of the match: " + record.manOfTheMatch()
                    + (record.manOfTheSeries() == null ? "." : ", of the series: " + record.manOfTheSeries() + "."));
        }
        return insights;
    }

    private static Summary summary(MatchRecord record) {
        List<Summary.TeamLine> teams = new ArrayList<>();
        for (MatchRecord.TeamRef team : record.teams()) {
            MatchRecord.InningsCard batted = record.innings().stream()
                    .filter(card -> card.battingTeamId().equals(team.id()))
                    .findFirst()
                    .orElse(null);
            teams.add(new Summary.TeamLine(team.id(), team.name(), team.shortName(),
                    batted == null ? null : batted.runs(), batted == null ? null : batted.wickets(),
                    batted == null ? null : batted.overs()));
        }
        return new Summary(record.id(), record.cycle(), record.title(), record.format(), record.venue(),
                record.endedAt(), record.result(), record.manOfTheMatch(), record.manOfTheSeries(), record.pitch(),
                record.weather(), teams);
    }

    private static String surname(String name) {
        int space = name.lastIndexOf(' ');
        return space < 0 ? name : name.substring(space + 1);
    }
}
