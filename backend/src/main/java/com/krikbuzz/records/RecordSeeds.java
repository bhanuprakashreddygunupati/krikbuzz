package com.krikbuzz.records;

import com.krikbuzz.match.DemoMatch;
import com.krikbuzz.match.Team;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Puts three completed chapters of the demo arena into the books on first boot, so the records section — and the
 * analysis built on it — has real games to read from the very first visit. Every card is built from shared
 * helpers over the actual demo squads; nothing here repeats itself.
 */
@Component
public class RecordSeeds implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(RecordSeeds.class);

    private static final String NOT_OUT = "not out";
    private static final String TITLE = "India vs Australia";
    private static final String FORMAT = "T20";
    private static final String TOSS_AUS_FIELD = "Australia won the toss and chose to field";
    private static final String TOSS_IND_BAT = "India won the toss and chose to bat";
    private static final String SERIES_STAR = "R Sharma";

    private static final String SHARMA = "ind-1";
    private static final String JAISWAL = "ind-2";
    private static final String KOHLI = "ind-3";
    private static final String YADAV = "ind-4";
    private static final String PANT = "ind-5";
    private static final String PANDYA = "ind-6";
    private static final String JADEJA = "ind-7";
    private static final String PATEL = "ind-8";
    private static final String KULDEEP = "ind-9";
    private static final String ARSHDEEP = "ind-10";
    private static final String BUMRAH = "ind-11";
    private static final String HEAD = "aus-1";
    private static final String WARNER = "aus-2";
    private static final String MARSH = "aus-3";
    private static final String SMITH = "aus-4";
    private static final String MAXWELL = "aus-5";
    private static final String INGLIS = "aus-6";
    private static final String STOINIS = "aus-7";
    private static final String CUMMINS = "aus-8";
    private static final String STARC = "aus-9";
    private static final String ZAMPA = "aus-10";
    private static final String HAZLEWOOD = "aus-11";

    private static final Map<String, String> NAMES = names();

    private final MatchRecordRepository records;

    public RecordSeeds(MatchRecordRepository records) {
        this.records = records;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!records.findByMatchIdOrderByEndedAtDesc(DemoMatch.ID).isEmpty()) {
            return;
        }
        records.saveAll(List.of(chapterOne(), chapterTwo(), chapterThree()));
        log.info("Seeded three completed chapters of the demo arena into the match records");
    }

    // ------------------------------------------------------------------ chapter one: the Kolkata turner

    private static MatchRecord chapterOne() {
        Conditions.Condition conditions = Conditions.forCycle(2);
        List<MatchRecord.InningsCard> cards = List.of(
                card(1, DemoMatch.INDIA, DemoMatch.AUSTRALIA, 183, 7, "20",
                        List.of(
                                bat(SHARMA, "c Inglis b Starc", 41, 28, 5, 1),
                                bat(JAISWAL, "b Hazlewood", 12, 9, 2, 0),
                                bat(KOHLI, "lbw b Zampa", 22, 20, 1, 0),
                                bat(YADAV, "c Smith b Zampa", 8, 6, 1, 0),
                                bat(PANT, NOT_OUT, 44, 31, 4, 2),
                                bat(PANDYA, "c Maxwell b Cummins", 26, 15, 1, 2),
                                bat(JADEJA, "run out (Head)", 18, 11, 2, 0),
                                bat(PATEL, "c Warner b Cummins", 5, 3, 0, 0)),
                        List.of(
                                bowl(CUMMINS, "4.0", 0, 33, 2),
                                bowl(STARC, "4.0", 0, 41, 1),
                                bowl(HAZLEWOOD, "4.0", 1, 27, 1),
                                bowl(ZAMPA, "4.0", 0, 31, 2),
                                bowl(MAXWELL, "4.0", 0, 34, 0))),
                card(2, DemoMatch.AUSTRALIA, DemoMatch.INDIA, 175, 8, "20",
                        List.of(
                                bat(HEAD, "c Pant b Bumrah", 30, 22, 4, 1),
                                bat(WARNER, "b Kuldeep", 24, 19, 3, 1),
                                bat(MARSH, "c Kohli b Jadeja", 15, 12, 1, 1),
                                bat(SMITH, "lbw b Kuldeep", 33, 28, 2, 0),
                                bat(MAXWELL, "b Kuldeep", 9, 7, 0, 1),
                                bat(INGLIS, "c Yadav b Arshdeep", 21, 15, 2, 1),
                                bat(STOINIS, "c Jadeja b Bumrah", 17, 10, 1, 1),
                                bat(CUMMINS, NOT_OUT, 8, 6, 1, 0),
                                bat(STARC, "run out (Pant)", 4, 3, 0, 0),
                                bat(ZAMPA, NOT_OUT, 6, 4, 1, 0)),
                        List.of(
                                bowl(BUMRAH, "4.0", 0, 29, 2),
                                bowl(ARSHDEEP, "4.0", 0, 36, 1),
                                bowl(PANDYA, "4.0", 0, 38, 0),
                                bowl(JADEJA, "4.0", 0, 30, 1),
                                bowl(KULDEEP, "4.0", 0, 27, 3))));
        List<MatchRecord.CommentaryLine> story = List.of(
                line(1, 2, 0, "Starc finds Sharma's edge and Inglis takes it — the turner has company early."),
                line(1, 4, 2, "Zampa drags one past Kohli's pad. Given. The dry surface is already biting."),
                line(1, 7, 1, "Pant sweeps Zampa into the stand — the first six of the night, and Kolkata wakes up."),
                line(1, 12, 5, "Yadav holes out to Smith at long-on. Zampa has two and the middle is open."),
                line(1, 16, 3, "Pandya goes down the ground, then flat and hard over cover — fifteen off the over."),
                line(1, 19, 5, "183 for 7. Pant carries his bat for 44 and India have something to bowl at."),
                line(2, 2, 1, "Bumrah nips one back through Head — off stump out of the ground, first strike."),
                line(2, 7, 4, "Kuldeep tosses it wide, Warner reaches, and the stumping is quick as a flash."),
                line(2, 11, 2, "Smith pads up and is trapped dead in front. Kuldeep has two and the chase is wobbling."),
                line(2, 18, 0, "Maxwell swings across the line and loses leg stump. Kuldeep has three on his beloved turner."),
                line(2, 19, 3, "Stoinis finds Jadeja's hands at long-on. 31 needed off 9 — the asking rate has gone."),
                line(2, 19, 5, "Bumrah closes it out: eight runs. India take the chapter on a pitch that belonged to spin."));
        List<MatchRecord.Matchup> duels = List.of(
                duel(SHARMA, STARC, 11, 12, 2, 0, 1),
                duel(KOHLI, ZAMPA, 9, 6, 1, 0, 1),
                duel(YADAV, ZAMPA, 5, 4, 0, 0, 1),
                duel(SMITH, KULDEEP, 14, 11, 1, 0, 1),
                duel(WARNER, KULDEEP, 8, 6, 1, 0, 1),
                duel(MAXWELL, KULDEEP, 4, 9, 0, 1, 1),
                duel(HEAD, BUMRAH, 10, 9, 1, 0, 1));
        return record(1, "Eden Gardens, Kolkata", "2026-12-19T14:35:00Z", "India won by 8 runs", TOSS_AUS_FIELD,
                "K Yadav", conditions, cards, story, duels);
    }

    // ------------------------------------------------------------------ chapter two: the Perth green top

    private static MatchRecord chapterTwo() {
        Conditions.Condition conditions = Conditions.forCycle(0);
        List<MatchRecord.InningsCard> cards = List.of(
                card(1, DemoMatch.INDIA, DemoMatch.AUSTRALIA, 147, 10, "19.2",
                        List.of(
                                bat(SHARMA, "c Inglis b Hazlewood", 8, 9, 1, 0),
                                bat(JAISWAL, "b Starc", 3, 7, 0, 0),
                                bat(KOHLI, "c Smith b Hazlewood", 21, 24, 2, 0),
                                bat(YADAV, "b Cummins", 14, 12, 2, 0),
                                bat(PANT, "c Inglis b Starc", 35, 28, 3, 1),
                                bat(PANDYA, "c Marsh b Cummins", 22, 16, 1, 2),
                                bat(JADEJA, "b Hazlewood", 17, 14, 2, 0),
                                bat(PATEL, "lbw b Zampa", 9, 8, 1, 0),
                                bat(KULDEEP, "c Head b Starc", 4, 5, 0, 0),
                                bat(ARSHDEEP, "b Cummins", 2, 2, 0, 0),
                                bat(BUMRAH, NOT_OUT, 1, 1, 0, 0)),
                        List.of(
                                bowl(HAZLEWOOD, "3.2", 0, 24, 3),
                                bowl(STARC, "4.0", 0, 30, 3),
                                bowl(CUMMINS, "4.0", 0, 31, 3),
                                bowl(ZAMPA, "4.0", 0, 29, 1),
                                bowl(MAXWELL, "4.0", 0, 31, 0))),
                card(2, DemoMatch.AUSTRALIA, DemoMatch.INDIA, 148, 5, "18.4",
                        List.of(
                                bat(HEAD, "c Kohli b Bumrah", 12, 10, 2, 0),
                                bat(WARNER, "c Pant b Arshdeep", 20, 18, 2, 1),
                                bat(MARSH, "b Pandya", 34, 29, 3, 1),
                                bat(SMITH, NOT_OUT, 41, 35, 4, 0),
                                bat(MAXWELL, "c Jadeja b Kuldeep", 16, 10, 1, 1),
                                bat(INGLIS, "b Bumrah", 14, 11, 1, 0),
                                bat(STOINIS, NOT_OUT, 7, 5, 1, 0)),
                        List.of(
                                bowl(BUMRAH, "4.0", 0, 26, 2),
                                bowl(ARSHDEEP, "4.0", 0, 31, 1),
                                bowl(PANDYA, "4.0", 0, 28, 1),
                                bowl(JADEJA, "3.0", 0, 24, 0),
                                bowl(KULDEEP, "3.4", 0, 25, 1))));
        List<MatchRecord.CommentaryLine> story = List.of(
                line(1, 0, 1, "Hazlewood's second ball lifts from a length and Sharma feathers it behind. Green top, green light for the quicks."),
                line(1, 1, 4, "Starc yorks Jaiswal stone dead. Two down, and the ball is still talking."),
                line(1, 5, 2, "Kohli hangs the bat out away from his body — Smith settles under it at second slip."),
                line(1, 12, 0, "Pant alone fights it: pulled for six, then slashed for four. 35 of real character."),
                line(1, 16, 3, "Hazlewood returns and knocks over Jadeja's off stump with the first ball of the spell."),
                line(1, 19, 1, "All out for 147. The green top has taken every wicket but one."),
                line(2, 2, 2, "Bumrah strikes back — Head's pull finds Kohli at square leg. Game on, briefly."),
                line(2, 8, 4, "Marsh drags Pandya back onto the stumps. He made 34 of nerve on a difficult track."),
                line(2, 13, 1, "Maxwell picks out Jadeja in the deep. Australia still need 23, and Smith is still there."),
                line(2, 18, 0, "Smith leans into a cover drive and the scores are level. Ice in the veins."),
                line(2, 18, 4, "Stoinis clips it through midwicket — Australia win by five wickets and square the story."));
        List<MatchRecord.Matchup> duels = List.of(
                duel(SHARMA, HAZLEWOOD, 8, 4, 0, 0, 1),
                duel(KOHLI, HAZLEWOOD, 12, 9, 1, 0, 1),
                duel(JAISWAL, STARC, 6, 2, 0, 0, 1),
                duel(PANT, STARC, 10, 12, 1, 0, 1),
                duel(JADEJA, HAZLEWOOD, 7, 5, 0, 0, 1),
                duel(MARSH, PANDYA, 9, 10, 1, 0, 1),
                duel(HEAD, BUMRAH, 7, 6, 1, 0, 1));
        return record(2, "Perth Strip", "2026-12-20T14:35:00Z", "Australia won by 5 wickets", TOSS_AUS_FIELD,
                "J Hazlewood", conditions, cards, story, duels);
    }

    // ------------------------------------------------------------------ chapter three: the Mumbai belter

    private static MatchRecord chapterThree() {
        Conditions.Condition conditions = Conditions.forCycle(1);
        List<MatchRecord.InningsCard> cards = List.of(
                card(1, DemoMatch.INDIA, DemoMatch.AUSTRALIA, 204, 4, "20",
                        List.of(
                                bat(SHARMA, "c Starc b Zampa", 88, 54, 8, 4),
                                bat(JAISWAL, "c Head b Cummins", 24, 15, 3, 1),
                                bat(KOHLI, NOT_OUT, 79, 51, 6, 3),
                                bat(YADAV, "c Warner b Maxwell", 6, 4, 0, 1),
                                bat(PANT, "b Starc", 2, 2, 0, 0),
                                bat(PANDYA, NOT_OUT, 3, 2, 0, 0)),
                        List.of(
                                bowl(CUMMINS, "4.0", 0, 44, 1),
                                bowl(STARC, "4.0", 0, 46, 1),
                                bowl(HAZLEWOOD, "4.0", 0, 41, 0),
                                bowl(ZAMPA, "4.0", 0, 38, 1),
                                bowl(MAXWELL, "4.0", 0, 33, 1))),
                card(2, DemoMatch.AUSTRALIA, DemoMatch.INDIA, 197, 7, "20",
                        List.of(
                                bat(HEAD, "b Bumrah", 44, 26, 6, 1),
                                bat(WARNER, "c Kohli b Patel", 27, 20, 3, 1),
                                bat(MARSH, "c Yadav b Kuldeep", 31, 22, 2, 2),
                                bat(SMITH, "run out (Jadeja)", 18, 14, 1, 0),
                                bat(MAXWELL, "c Pant b Bumrah", 38, 19, 2, 4),
                                bat(INGLIS, "b Arshdeep", 12, 9, 1, 0),
                                bat(STOINIS, "c Jadeja b Bumrah", 9, 6, 0, 1),
                                bat(CUMMINS, NOT_OUT, 10, 7, 1, 1),
                                bat(STARC, NOT_OUT, 2, 1, 0, 0)),
                        List.of(
                                bowl(BUMRAH, "4.0", 0, 36, 3),
                                bowl(ARSHDEEP, "4.0", 0, 41, 1),
                                bowl(PANDYA, "4.0", 0, 42, 0),
                                bowl(JADEJA, "2.0", 0, 18, 0),
                                bowl(PATEL, "3.0", 0, 27, 1),
                                bowl(KULDEEP, "3.0", 0, 30, 1))));
        List<MatchRecord.CommentaryLine> story = List.of(
                line(1, 1, 2, "Sharma greets the belter with a pull that lands two rows back. The pitch has nothing for anyone."),
                line(1, 4, 1, "Jaiswal cuts, cuts again — 24 off 15 and Cummins is already changing fields."),
                line(1, 9, 3, "Sharma reaches fifty with a whip over midwicket. This is a batting surface and he knows it."),
                line(1, 13, 2, "Zampa tosses it up, Sharma skims it straight to long-off. 88, and the crowd rises with him."),
                line(1, 19, 5, "204 for 4. Kohli walks off 79 not out, having milked the last five overs like a hymn."),
                line(2, 3, 0, "Head answers immediately: six, four, four off Arshdeep. The belter is playing both ways."),
                line(2, 8, 2, "Patel slows it down and Warner picks out Kohli. India needed that badly."),
                line(2, 14, 4, "Maxwell is dropping to one knee and launching Bumrah over fine leg — the gamble of the night."),
                line(2, 17, 1, "Bumrah wins the duel: Maxwell skies it, Pant circles, and the catch is his."),
                line(2, 18, 3, "Smith is run out by a direct hit from Jadeja. The stadium didn't even see it happen."),
                line(2, 19, 2, "Bumrah, last over, three wickets in the match — India win by seven runs and the series is theirs."));
        List<MatchRecord.Matchup> duels = List.of(
                duel(SHARMA, ZAMPA, 13, 17, 2, 1, 1),
                duel(KOHLI, HAZLEWOOD, 15, 19, 2, 0, 0),
                duel(MAXWELL, BUMRAH, 9, 14, 1, 2, 1),
                duel(HEAD, BUMRAH, 11, 15, 2, 1, 1),
                duel(WARNER, PATEL, 7, 5, 0, 0, 1),
                duel(MARSH, KULDEEP, 8, 8, 1, 0, 1));
        return record(3, "Wankhede-style Arena, Mumbai", "2026-12-21T14:35:00Z", "India won by 7 runs", TOSS_IND_BAT,
                "R Sharma", conditions, cards, story, duels);
    }

    // ------------------------------------------------------------------ the shared builders

    private static MatchRecord record(int chapter, String venue, String endedAt, String result, String toss,
            String manOfTheMatch, Conditions.Condition conditions, List<MatchRecord.InningsCard> cards,
            List<MatchRecord.CommentaryLine> story, List<MatchRecord.Matchup> duels) {
        return new MatchRecord(chapterId(chapter), DemoMatch.ID, 0, TITLE, FORMAT, venue, Instant.parse(endedAt),
                result, toss, List.of(ref(DemoMatch.INDIA), ref(DemoMatch.AUSTRALIA)), cards, manOfTheMatch,
                SERIES_STAR, conditions.pitch(), conditions.weather(), story, duels);
    }

    private static String chapterId(int chapter) {
        return DemoMatch.ID + ":chapter-" + chapter;
    }

    private static MatchRecord.TeamRef ref(Team team) {
        return new MatchRecord.TeamRef(team.id(), team.name(), team.shortName());
    }

    private static MatchRecord.InningsCard card(int number, Team batting, Team bowling, int runs, int wickets,
            String overs, List<MatchRecord.BattingRow> battingCard, List<MatchRecord.BowlingRow> bowlingCard) {
        return new MatchRecord.InningsCard(number, batting.id(), batting.name(), bowling.id(), bowling.name(), runs,
                wickets, overs, battingCard, bowlingCard);
    }

    private static MatchRecord.BattingRow bat(String playerId, String dismissal, int runs, int balls, int fours,
            int sixes) {
        return new MatchRecord.BattingRow(playerId, NAMES.get(playerId), dismissal, runs, balls, fours, sixes,
                !NOT_OUT.equals(dismissal));
    }

    private static MatchRecord.BowlingRow bowl(String playerId, String overs, int maidens, int runs, int wickets) {
        int dot = overs.indexOf('.');
        int balls = Integer.parseInt(overs.substring(0, dot)) * 6 + Integer.parseInt(overs.substring(dot + 1));
        double economy = balls == 0 ? 0 : Math.round(runs * 600.0 / balls) / 100.0;
        return new MatchRecord.BowlingRow(playerId, NAMES.get(playerId), overs, maidens, runs, wickets, economy);
    }

    private static MatchRecord.CommentaryLine line(int innings, int over, int ball, String text) {
        return new MatchRecord.CommentaryLine(innings, over, ball, text);
    }

    private static MatchRecord.Matchup duel(String batterId, String bowlerId, int balls, int runs, int fours,
            int sixes, int dismissals) {
        return new MatchRecord.Matchup(batterId, NAMES.get(batterId), bowlerId, NAMES.get(bowlerId), balls, runs,
                fours, sixes, dismissals);
    }

    private static Map<String, String> names() {
        Map<String, String> names = new HashMap<>();
        for (Team team : List.of(DemoMatch.INDIA, DemoMatch.AUSTRALIA)) {
            team.players().forEach(player -> names.put(player.id(), player.name()));
        }
        return names;
    }
}
