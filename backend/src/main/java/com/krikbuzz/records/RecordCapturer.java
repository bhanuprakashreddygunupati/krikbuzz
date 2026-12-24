package com.krikbuzz.records;

import com.krikbuzz.ai.CommentaryRepository;
import com.krikbuzz.ball.Ball;
import com.krikbuzz.ball.BallCommitted;
import com.krikbuzz.ball.BallRepository;
import com.krikbuzz.match.BatterLine;
import com.krikbuzz.match.BowlerLine;
import com.krikbuzz.match.Innings;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.Team;
import com.krikbuzz.match.WicketFall;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;

/**
 * Writes the full record of a game the moment its last ball lands, straight from the match state, the balls and
 * the commentary already stored — nothing in the engine has to know this exists.
 */
@Service
public class RecordCapturer {

    private static final Logger log = LoggerFactory.getLogger(RecordCapturer.class);
    private static final int MAX_LINES = 2000;

    private final BallRepository balls;
    private final CommentaryRepository commentary;
    private final MatchRecordRepository records;

    public RecordCapturer(BallRepository balls, CommentaryRepository commentary, MatchRecordRepository records) {
        this.balls = balls;
        this.commentary = commentary;
        this.records = records;
    }

    @EventListener
    public void onBall(BallCommitted event) {
        if (!event.matchFinished()) {
            return;
        }
        try {
            capture(event.match());
        } catch (RuntimeException e) {
            // The record is a gift to the analysts; a failure here must never touch the live game.
            log.warn("Could not write the record of cycle {}: {}", event.match().getCycle(), e.getMessage());
        }
    }

    /** The id of the record a finished cycle is written to. */
    public static String recordId(String matchId, int cycle) {
        return matchId + ":" + cycle;
    }

    void capture(Match match) {
        String id = recordId(match.getId(), match.getCycle());
        if (records.findById(id).isPresent()) {
            return;
        }
        List<Ball> cycleBalls = balls.findByMatchIdAndCycleOrderBySeqAsc(match.getId(), match.getCycle());
        Map<String, String> names = namesOf(match);
        Conditions.Condition conditions = Conditions.forCycle(match.getCycle());
        List<MatchRecord.InningsCard> cards = cardsOf(match);

        MatchRecord record = new MatchRecord(
                id,
                match.getId(),
                match.getCycle(),
                match.getTitle(),
                match.getFormat(),
                match.getVenue(),
                Instant.now(),
                match.getResult() == null ? "Match over" : match.getResult(),
                match.getToss() == null ? null : match.getToss().text(),
                match.getTeams().stream()
                        .map(team -> new MatchRecord.TeamRef(team.id(), team.name(), team.shortName()))
                        .toList(),
                cards,
                manOfTheMatch(cards),
                manOfTheSeries(match.getId(), cards),
                conditions.pitch(),
                conditions.weather(),
                commentaryOf(match, cycleBalls),
                matchupsOf(cycleBalls, names));
        records.save(record);
        log.info("Wrote the full record of cycle {} of '{}'", match.getCycle(), match.getId());
    }

    private static Map<String, String> namesOf(Match match) {
        Map<String, String> names = new HashMap<>();
        for (Team team : match.getTeams()) {
            team.players().forEach(player -> names.put(player.id(), player.name()));
        }
        return names;
    }

    private static List<MatchRecord.InningsCard> cardsOf(Match match) {
        List<MatchRecord.InningsCard> cards = new ArrayList<>();
        for (Innings innings : match.getInnings()) {
            cards.add(new MatchRecord.InningsCard(
                    innings.getNumber(),
                    innings.getBattingTeamId(),
                    teamName(match, innings.getBattingTeamId()),
                    innings.getBowlingTeamId(),
                    teamName(match, innings.getBowlingTeamId()),
                    innings.getRuns(),
                    innings.getWickets(),
                    com.krikbuzz.match.Overs.format(innings.getLegalBalls()),
                    innings.getBatting().stream().map(RecordCapturer::row).toList(),
                    innings.getBowling().stream().map(RecordCapturer::row).toList()));
        }
        return cards;
    }

    private static String teamName(Match match, String teamId) {
        Team team = match.team(teamId);
        return team == null ? teamId : team.name();
    }

    private static MatchRecord.BattingRow row(BatterLine line) {
        return new MatchRecord.BattingRow(line.playerId(), line.name(), line.dismissal(), line.runs(), line.balls(),
                line.fours(), line.sixes(), line.out());
    }

    private static MatchRecord.BowlingRow row(BowlerLine line) {
        double economy = line.balls() == 0 ? 0 : Math.round(line.runs() * 600.0 / line.balls()) / 100.0;
        return new MatchRecord.BowlingRow(line.playerId(), line.name(),
                com.krikbuzz.match.Overs.format(line.balls()), line.maidens(), line.runs(), line.wickets(), economy);
    }

    /** The player of the day: the biggest haul of runs, or the deadliest spell, whichever weighed more. */
    private static String manOfTheMatch(List<MatchRecord.InningsCard> cards) {
        String best = null;
        long bestImpact = -1;
        for (MatchRecord.InningsCard card : cards) {
            for (MatchRecord.BattingRow row : card.batting()) {
                long impact = row.runs();
                if (impact > bestImpact) {
                    bestImpact = impact;
                    best = row.name();
                }
            }
            for (MatchRecord.BowlingRow row : card.bowling()) {
                long impact = (long) row.wickets() * 20 + Math.max(0, 30 - row.runs() / 4);
                if (impact > bestImpact) {
                    bestImpact = impact;
                    best = row.name();
                }
            }
        }
        return best;
    }

    /** The player of the series: the heaviest scorer across every record of this match, this game included. */
    private String manOfTheSeries(String matchId, List<MatchRecord.InningsCard> current) {
        Map<String, Long> impact = new HashMap<>();
        for (MatchRecord stored : records.findByMatchIdOrderByEndedAtDesc(matchId)) {
            addImpact(impact, stored.innings());
        }
        addImpact(impact, current);
        return impact.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(null);
    }

    private static void addImpact(Map<String, Long> impact, List<MatchRecord.InningsCard> cards) {
        for (MatchRecord.InningsCard card : cards) {
            for (MatchRecord.BattingRow row : card.batting()) {
                impact.merge(row.name(), (long) row.runs(), Long::sum);
            }
            for (MatchRecord.BowlingRow row : card.bowling()) {
                impact.merge(row.name(), (long) row.wickets() * 20, Long::sum);
            }
        }
    }

    /** The whole story of the game, ball by ball, from the commentary already written for each delivery. */
    private List<MatchRecord.CommentaryLine> commentaryOf(Match match, List<Ball> cycleBalls) {
        if (cycleBalls.isEmpty()) {
            return List.of();
        }
        Map<Long, String> lines = new HashMap<>();
        commentary.findByMatchIdAndBallSeqGreaterThanOrderByBallSeqAsc(
                        match.getId(), match.getCycleStartSeq() - 1, Limit.of(MAX_LINES))
                .forEach(line -> lines.put(line.ballSeq(), line.text()));
        List<MatchRecord.CommentaryLine> story = new ArrayList<>();
        for (Ball ball : cycleBalls) {
            String text = lines.getOrDefault(ball.seq(), ball.text());
            story.add(new MatchRecord.CommentaryLine(ball.innings(), ball.over(), ball.ball(), text));
        }
        return story;
    }

    /** Every batter against every bowler they faced, with the dismissials that decided the argument. */
    private static List<MatchRecord.Matchup> matchupsOf(List<Ball> cycleBalls, Map<String, String> names) {
        Map<String, long[]> tally = new HashMap<>();
        for (Ball ball : cycleBalls) {
            String batterId = ball.strikerId();
            String bowlerId = ball.delivery().bowlerId();
            if (batterId == null || bowlerId == null) {
                continue;
            }
            boolean faced = ball.legal() || ball.runs() > 0;
            if (!faced) {
                continue;
            }
            long[] line = tally.computeIfAbsent(batterId + "|" + bowlerId, key -> new long[5]);
            line[0]++;                                   // balls faced
            line[1] += ball.delivery().batRuns();        // runs off the bat
            if (ball.delivery().batRuns() == 4) {
                line[2]++;
            }
            if (ball.delivery().batRuns() == 6) {
                line[3]++;
            }
            WicketFall wicket = ball.wicket();
            if (wicket != null && wicket.batter() != null && batterId.equals(wicket.batter().playerId())) {
                line[4]++;                               // dismissed by this bowler
            }
        }
        List<MatchRecord.Matchup> matchups = new ArrayList<>();
        tally.forEach((key, line) -> {
            String batterId = key.substring(0, key.indexOf('|'));
            String bowlerId = key.substring(key.indexOf('|') + 1);
            matchups.add(new MatchRecord.Matchup(batterId, names.getOrDefault(batterId, batterId), bowlerId,
                    names.getOrDefault(bowlerId, bowlerId), (int) line[0], (int) line[1], (int) line[2], (int) line[3],
                    (int) line[4]));
        });
        matchups.sort(Comparator.comparingInt((MatchRecord.Matchup row) -> row.dismissals()).reversed()
                .thenComparing(row -> row.batter()));
        return matchups;
    }
}
