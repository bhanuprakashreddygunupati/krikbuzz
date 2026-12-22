package com.krikbuzz.ai;

import com.krikbuzz.ai.Question.OverChoice;
import com.krikbuzz.ball.Ball;
import com.krikbuzz.ball.BallRepository;
import com.krikbuzz.match.BatterLine;
import com.krikbuzz.match.BowlerLine;
import com.krikbuzz.match.DismissalType;
import com.krikbuzz.match.Extras;
import com.krikbuzz.match.FallOfWicket;
import com.krikbuzz.match.Innings;
import com.krikbuzz.match.LiveScore;
import com.krikbuzz.match.Match;
import com.krikbuzz.match.MatchStatus;
import com.krikbuzz.match.OverSummary;
import com.krikbuzz.match.Overs;
import com.krikbuzz.match.Partnership;
import com.krikbuzz.match.PastResult;
import com.krikbuzz.match.Player;
import com.krikbuzz.match.PlayerRole;
import com.krikbuzz.match.Team;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.function.ToIntFunction;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Looks up what a question needs in the stored match and puts it into plain sentences. All arithmetic happens here, so
 * a model that rewords the sentences never has to calculate anything.
 */
@Component
class MatchFacts {

    /**
     * @param facts   verified sentences without a full stop, the most relevant first; empty when data is missing
     * @param missing why the question cannot be answered, or null
     */
    record Findings(List<String> facts, String missing) {

        static Findings of(String... facts) {
            return new Findings(List.of(facts), null);
        }

        static Findings of(List<String> facts) {
            return new Findings(facts, null);
        }

        static Findings missing(String reason) {
            return new Findings(List.of(), reason);
        }

        boolean isMissing() {
            return missing != null;
        }
    }

    /** Fewer balls than this say little about how fast someone scores. */
    private static final int MIN_BALLS_FOR_RATE = 10;
    private static final Pattern NOT_RECORDED = Pattern.compile(
            "\\b(old|age|average|career|captain|height|tall|born|birthday|married|wife|salary|speed|kph|record|ranking"
                    + "|ipl|odi|odis|test|tests|dropped|world cup)\\b");
    private static final Comparator<BatterLine> MOST_RUNS =
            Comparator.comparingInt(BatterLine::runs).reversed().thenComparingInt(BatterLine::balls);
    private static final Comparator<BowlerLine> BEST_FIGURES = Comparator.comparingInt(BowlerLine::wickets).reversed()
            .thenComparingDouble(BowlerLine::economy);

    private final BallRepository balls;

    MatchFacts(BallRepository balls) {
        this.balls = balls;
    }

    Findings find(Question question, Match match) {
        if (question.stranger() != null) {
            return Findings.missing("nobody called %s is playing in this match".formatted(question.stranger()));
        }
        if (question.innings() != null && question.innings() > match.getInnings().size()) {
            return Findings.missing("the second innings has not started yet");
        }
        LiveScore score = match.getCurrentScore();
        return switch (question.topic()) {
            case SCORE -> score(question, match);
            case SCORE_AFTER -> scoreAfter(question, match);
            case RUN_RATE -> runRate(question, match);
            case CHASE -> chase(match);
            case OVERS_LEFT -> oversLeft(match);
            case PLAYER -> players(question, match);
            case HEAD_TO_HEAD -> headToHead(question, match);
            case TOP_SCORER -> topScorer(battingInnings(question, match)).map(Findings::of)
                    .orElseGet(() -> Findings.missing("nobody has scored a run yet"));
            case STRIKE_RATES -> bestStrikeRate(battingInnings(question, match)).map(Findings::of)
                    .orElseGet(() -> Findings.missing("nobody has faced %d balls yet".formatted(MIN_BALLS_FOR_RATE)));
            case MILESTONES -> milestones(question, match);
            case OPENERS -> Findings.of(battingInnings(question, match).stream()
                    .map(innings -> openers(match, innings)).toList());
            case KEEPERS -> Findings.of(teams(question, match).stream()
                    .flatMap(team -> team.players().stream()
                            .filter(player -> player.role() == PlayerRole.KEEPER)
                            .map(player -> "%s keeps wicket for %s".formatted(player.name(), team.name()))).toList());
            case BEST_BOWLER -> bestBowler(bowlingInnings(question, match)).map(Findings::of)
                    .orElseGet(() -> Findings.missing("nobody has bowled yet"));
            case PARTNERSHIP -> partnership(question, match);
            case EXTRAS -> extras(question, match);
            case BOUNDARIES -> boundaries(question, match);
            case OVER -> over(question, match);
            case WICKETS -> wickets(question, match);
            case AT_THE_CREASE -> atTheCrease(match);
            case TOSS -> Findings.of(match.getToss().text());
            case VENUE -> Findings.of("The match is being played at " + match.getVenue());
            case LINE_UP -> Findings.of(teams(question, match).stream().map(MatchFacts::lineUp).toList());
            case RESULT -> match.getStatus() == MatchStatus.COMPLETED
                    ? Findings.of(append(List.of(match.getResult()), totals(match)))
                    : Findings.of("The match is still being played", standing(match), score.summary());
            case PAST_RESULTS -> pastResults(match);
            case PROSPECTS -> match.getStatus() == MatchStatus.COMPLETED
                    ? Findings.of(match.getResult())
                    : Findings.of("Nobody can know the result yet, and I do not guess", standing(match),
                            score.summary());
            case OTHER -> Findings.missing("it is not about something I can look up in this match");
        };
    }

    /** Everything a model may need for a question that the rules could not classify. */
    List<String> everything(Match match) {
        List<String> facts = new ArrayList<>(totals(match));
        facts.add(match.getCurrentScore().summary());
        facts.add(match.getToss().text());
        if (match.getStatus() != MatchStatus.COMPLETED) {
            facts.addAll(atTheCrease(match).facts());
        }
        for (Innings innings : match.getInnings()) {
            innings.getBatting().forEach(line -> facts.add(batting(line)));
            innings.getBowling().forEach(line -> facts.add(bowling(line)));
            biggestPartnership(innings).ifPresent(facts::add);
            facts.add(extras(match, innings));
        }
        return facts;
    }

    static String total(Match match, Innings innings) {
        Team batting = battingTeam(match, innings);
        String team = batting.name();
        String overs = overs(innings.getLegalBalls());
        String rate = rate(Overs.rate(innings.getRuns(), innings.getLegalBalls()));
        if (innings.getWickets() == batting.players().size() - 1) {
            return "%s were all out for %d in %s, at %s an over".formatted(team, innings.getRuns(), overs, rate);
        }
        return "%s %s %d/%d %s %s, at %s an over".formatted(team, innings.isComplete() ? "made" : "are",
                innings.getRuns(), innings.getWickets(), innings.isComplete() ? "in" : "after", overs, rate);
    }

    static Optional<String> topScorer(List<Innings> innings) {
        return innings.stream().flatMap(each -> each.getBatting().stream())
                .filter(line -> line.runs() > 0)
                .min(MOST_RUNS)
                .map(line -> "%s is the top scorer with %d off %d balls, including %s and %s".formatted(line.name(),
                        line.runs(), line.balls(), count(line.fours(), "four"), count(line.sixes(), "six")));
    }

    static Optional<String> bestBowler(List<Innings> innings) {
        return innings.stream().flatMap(each -> each.getBowling().stream())
                .filter(line -> line.balls() > 0)
                .min(BEST_FIGURES)
                .map(line -> "%s has the best figures with %d for %d in %s".formatted(line.name(),
                        line.wickets(), line.runs(), overs(line.balls())));
    }

    static Optional<String> biggestPartnership(Innings innings) {
        return innings.getPartnerships().stream()
                .filter(stand -> stand.runs() > 0)
                .max(Comparator.comparingInt(Partnership::runs))
                .map(stand -> "The biggest partnership is %d off %d balls between %s and %s".formatted(stand.runs(),
                        stand.balls(), stand.batter1(), stand.batter2()));
    }

    private static List<String> totals(Match match) {
        return match.getInnings().reversed().stream().map(innings -> total(match, innings)).toList();
    }

    /** The total of the side that is batting, or that batted last. */
    private static String standing(Match match) {
        return total(match, match.currentInnings());
    }

    private Findings score(Question question, Match match) {
        List<Innings> chosen = battingInnings(question, match);
        if (chosen.isEmpty()) {
            return Findings.missing("%s have not batted yet".formatted(match.team(question.teamId()).name()));
        }
        List<String> facts = new ArrayList<>(chosen.reversed().stream()
                .map(innings -> total(match, innings)).toList());
        if (chosen.contains(match.currentInnings())) {
            facts.add(match.getCurrentScore().summary());
        }
        return Findings.of(facts);
    }

    private Findings scoreAfter(Question question, Match match) {
        int overs = question.over().number();
        List<String> facts = battingInnings(question, match).reversed().stream()
                .flatMap(innings -> innings.over(overs - 1).filter(OverSummary::finished).stream()
                        .map(over -> "%s were %d/%d after %s".formatted(battingTeam(match, innings).name(),
                                over.score(), over.wicketsDown(), count(overs, "over"))))
                .toList();
        return facts.isEmpty()
                ? Findings.missing("over %d has not been completed yet".formatted(overs)) : Findings.of(facts);
    }

    private Findings runRate(Question question, Match match) {
        LiveScore score = match.getCurrentScore();
        List<String> facts = new ArrayList<>(battingInnings(question, match).reversed().stream()
                .map(innings -> "%s run rate is %s".formatted(possessive(battingTeam(match, innings).name()),
                        rate(Overs.rate(innings.getRuns(), innings.getLegalBalls())))).toList());
        if (score.requiredRunRate() != null && match.getStatus() == MatchStatus.LIVE) {
            facts.add("The required run rate is " + rate(score.requiredRunRate()));
        }
        return facts.isEmpty() ? Findings.missing("that side has not batted yet") : Findings.of(facts);
    }

    private Findings chase(Match match) {
        LiveScore score = match.getCurrentScore();
        return switch (match.getStatus()) {
            case COMPLETED -> Findings.of(append(List.of(match.getResult()), totals(match)));
            case INNINGS_BREAK -> Findings.of(score.summary(), standing(match));
            case LIVE -> score.target() == null
                    ? Findings.missing("the first innings is still being played, so there is no target yet")
                    : Findings.of(score.summary(), "The target is %d".formatted(score.target()),
                            "The required run rate is " + rate(score.requiredRunRate()), standing(match));
        };
    }

    private Findings oversLeft(Match match) {
        if (match.getStatus() == MatchStatus.COMPLETED) {
            return Findings.of("The match is over", match.getResult());
        }
        LiveScore score = match.getCurrentScore();
        return Findings.of("%s left in the innings, which is %s".formatted(
                count(score.ballsRemaining(), "ball"), overs(score.ballsRemaining())), standing(match));
    }

    private Findings players(Question question, Match match) {
        if (NOT_RECORDED.matcher(question.text().toLowerCase(Locale.ROOT)).find()) {
            return Findings.missing("the match data does not include it");
        }
        if (question.mentions("dot", "dots", "catch", "catches", "caught", "stumping", "stumpings")
                && !question.mentions("out")) {
            return fromBallLog(question, match);
        }
        List<String> facts = new ArrayList<>();
        for (Player player : question.players()) {
            Optional<String> batting = match.getInnings().stream()
                    .flatMap(innings -> innings.batterLine(player.id()).stream()).findFirst().map(MatchFacts::batting);
            Optional<String> bowling = match.getInnings().stream()
                    .flatMap(innings -> innings.bowlerLine(player.id()).stream()).findFirst().map(MatchFacts::bowling);
            boolean aboutBowling = question.mentions("bowl", "bowled", "bowling", "wicket", "wickets", "economy",
                    "concede", "conceded", "gave", "given", "figures", "maiden", "maidens", "spell");
            boolean aboutBatting = question.mentions("bat", "batted", "batting", "score", "scored", "run", "runs",
                    "strike", "four", "fours", "six", "sixes", "out", "fifty", "century", "made", "hit");
            if (aboutBowling) {
                facts.add(bowling.orElse(player.name() + " has not bowled in this game"));
            } else if (batting.isEmpty() && bowling.isEmpty()) {
                facts.add(player.name() + " has not batted or bowled in this game yet");
            } else if (aboutBatting) {
                facts.add(batting.orElse(player.name() + " has not batted in this game yet"));
            } else {
                batting.ifPresent(facts::add);
                bowling.ifPresent(facts::add);
            }
        }
        return Findings.of(facts);
    }

    /** Counts what the scorecard leaves out: dot balls and catches. */
    private Findings fromBallLog(Question question, Match match) {
        List<Ball> bowled = balls.findByMatchIdAndCycleOrderBySeqAsc(match.getId(), match.getCycle());
        List<String> facts = new ArrayList<>();
        for (Player player : question.players()) {
            if (question.mentions("dot", "dots")) {
                List<Ball> dots = bowled.stream().filter(ball -> ball.legal() && ball.runs() == 0).toList();
                if (player.bowls()) {
                    facts.add("%s has bowled %s".formatted(player.name(), count((int) dots.stream()
                            .filter(ball -> ball.delivery().bowlerId().equals(player.id())).count(), "dot ball")));
                } else {
                    facts.add("%s has faced %s".formatted(player.name(), count((int) dots.stream()
                            .filter(ball -> ball.strikerId().equals(player.id())).count(), "dot ball")));
                }
            } else {
                facts.add("%s has taken %s and made %s".formatted(player.name(),
                        count(dismissals(bowled, player, DismissalType.CAUGHT), "catch"),
                        count(dismissals(bowled, player, DismissalType.STUMPED), "stumping")));
            }
        }
        return Findings.of(facts);
    }

    private static int dismissals(List<Ball> bowled, Player fielder, DismissalType type) {
        return (int) bowled.stream()
                .filter(ball -> ball.wicket() != null && ball.wicket().type() == type
                        && fielder.name().equals(ball.wicket().fielder()))
                .count();
    }

    private static Findings milestones(Question question, Match match) {
        List<Innings> chosen = battingInnings(question, match);
        int mark = question.mentions("century", "centuries", "hundred", "hundreds", "100", "100s")
                && !question.mentions("half") ? 100 : 50;
        List<String> facts = chosen.stream().flatMap(innings -> innings.getBatting().stream())
                .filter(line -> line.runs() >= mark)
                .sorted(MOST_RUNS)
                .map(line -> "%s has made %d off %d balls".formatted(line.name(), line.runs(), line.balls()))
                .toList();
        return facts.isEmpty()
                ? Findings.of(append(List.of("Nobody has reached %d in this game yet".formatted(mark)),
                        topScorer(chosen).stream().toList()))
                : Findings.of(facts);
    }

    private static Optional<String> bestStrikeRate(List<Innings> innings) {
        return innings.stream().flatMap(each -> each.getBatting().stream())
                .filter(line -> line.balls() >= MIN_BALLS_FOR_RATE)
                .max(Comparator.comparingDouble(BatterLine::strikeRate))
                .map(line -> "%s has the best strike rate, %s, with %d off %d balls (counting batters who faced %d or more)"
                        .formatted(line.name(), rate(line.strikeRate()), line.runs(), line.balls(),
                                MIN_BALLS_FOR_RATE));
    }

    private static String openers(Match match, Innings innings) {
        Partnership first = innings.getPartnerships().getFirst();
        return "%s and %s opened for %s and put on %d off %s".formatted(first.batter1(), first.batter2(),
                battingTeam(match, innings).name(), first.runs(), count(first.balls(), "ball"));
    }

    private Findings headToHead(Question question, Match match) {
        List<Ball> bowled = balls.findByMatchIdAndCycleOrderBySeqAsc(match.getId(), match.getCycle());
        List<String> facts = new ArrayList<>();
        for (Player batter : question.players()) {
            for (Player bowler : question.players()) {
                List<Ball> between = bowled.stream()
                        .filter(ball -> ball.strikerId().equals(batter.id())
                                && ball.delivery().bowlerId().equals(bowler.id()))
                        .toList();
                if (!between.isEmpty()) {
                    int runs = between.stream().mapToInt(ball -> ball.delivery().batRuns()).sum();
                    long faced = between.stream().filter(ball -> ball.delivery().isFaced()).count();
                    boolean out = between.stream().anyMatch(ball -> ball.wicket() != null
                            && ball.wicket().type().creditedToBowler()
                            && ball.wicket().batter().playerId().equals(batter.id()));
                    facts.add("%s has %d off %d balls against %s%s".formatted(batter.name(), runs, faced,
                            bowler.name(), out ? ", who got the wicket" : ""));
                }
            }
        }
        return facts.isEmpty()
                ? Findings.missing("%s have not faced each other in this game".formatted(question.players().stream()
                        .map(Player::name).collect(Collectors.joining(" and "))))
                : Findings.of(facts);
    }

    private Findings partnership(Question question, Match match) {
        List<Innings> chosen = question.innings() == null && question.teamId() == null
                ? List.of(match.currentInnings()) : battingInnings(question, match);
        List<String> facts = new ArrayList<>();
        for (Innings innings : chosen) {
            if (!innings.isComplete() && !question.mentions("biggest", "highest", "best", "largest", "longest", "top")) {
                innings.currentPartnership().ifPresent(stand -> facts.add(
                        "%s and %s have put on %d off %d balls for wicket %d".formatted(stand.batter1(),
                                stand.batter2(), stand.runs(), stand.balls(), stand.wicket())));
            }
            biggestPartnership(innings).ifPresent(facts::add);
        }
        return facts.isEmpty() ? Findings.missing("the required partnership data is unavailable") : Findings.of(facts);
    }

    private Findings over(Question question, Match match) {
        // "The cheapest over by India" is about the overs India bowled, not the ones their batters faced.
        boolean bowledByThem = question.teamId() != null && Pattern.compile("\\bby\\b|\\bbowl\\w*\\b|\\bconced\\w*\\b")
                .matcher(question.text().toLowerCase(Locale.ROOT)).find();
        Innings innings = question.innings() == null && question.teamId() == null
                ? match.currentInnings()
                : (bowledByThem ? bowlingInnings(question, match) : battingInnings(question, match)).stream()
                        .reduce((first, second) -> second).orElse(null);
        if (innings == null || innings.getOvers().isEmpty()) {
            return Findings.missing("no over has been bowled in that innings yet");
        }
        List<OverSummary> finished = innings.getOvers().stream().filter(OverSummary::finished).toList();
        OverChoice choice = question.over();
        Optional<OverSummary> over = switch (choice.kind()) {
            case NUMBERED, AFTER -> innings.over(choice.number() - 1);
            case CURRENT -> innings.latestOver();
            case LAST -> finished.isEmpty() ? Optional.empty() : Optional.of(finished.getLast());
            case MOST_EXPENSIVE -> finished.stream().max(Comparator.comparingInt(OverSummary::runs));
            case CHEAPEST -> finished.stream().min(Comparator.comparingInt(OverSummary::runs));
        };
        return over.map(found -> Findings.of("Over %d%s, bowled by %s, %s %s and %s: %s".formatted(found.over() + 1,
                        found.finished() ? "" : ", still in progress", found.bowler(),
                        found.finished() ? "went for" : "has gone for", count(found.runs(), "run"),
                        count(found.wickets(), "wicket"), String.join(" ", found.deliveries()))))
                .orElseGet(() -> Findings.missing(choice.number() == null
                        ? "no over has been completed yet"
                        : "over %d has not been bowled in that innings".formatted(choice.number())));
    }

    private Findings wickets(Question question, Match match) {
        List<Innings> chosen = question.teamId() == null && question.innings() == null
                ? List.of(match.currentInnings()) : battingInnings(question, match);
        List<String> facts = new ArrayList<>();
        for (Innings innings : chosen) {
            if (!question.mentions("last", "latest", "recent") || innings.getWickets() == 0) {
                facts.add("%s have lost %s".formatted(battingTeam(match, innings).name(),
                        count(innings.getWickets(), "wicket")));
            }
            for (FallOfWicket fall : innings.getFallOfWickets().reversed()) {
                String how = innings.batterLine(fall.playerId()).map(BatterLine::dismissal).orElse("out");
                facts.add("Wicket %d: %s, %s, at %d in %s".formatted(fall.wicket(), fall.name(), how,
                        fall.score(), overs(fall.legalBalls())));
            }
        }
        return facts.isEmpty() ? Findings.missing("that side has not batted yet") : Findings.of(facts);
    }

    private Findings atTheCrease(Match match) {
        LiveScore score = match.getCurrentScore();
        if (match.getStatus() != MatchStatus.LIVE) {
            return Findings.missing("nobody is batting at the moment");
        }
        List<String> facts = new ArrayList<>();
        facts.add("%s is on strike with %d off %d balls".formatted(score.striker().name(), score.striker().runs(),
                score.striker().balls()));
        facts.add("%s is at the other end with %d off %d balls".formatted(score.nonStriker().name(),
                score.nonStriker().runs(), score.nonStriker().balls()));
        if (score.bowler() != null) {
            facts.add(bowling(score.bowler()));
        }
        return Findings.of(facts);
    }

    private static Findings pastResults(Match match) {
        if (match.getRecentResults().isEmpty()) {
            return Findings.missing("no earlier game has been completed yet");
        }
        return Findings.of(match.getRecentResults().stream()
                .map(past -> "%s: %s".formatted(past.result(), past.scores().stream()
                        .map(MatchFacts::pastScore).collect(Collectors.joining(", "))))
                .toList());
    }

    private static String pastScore(PastResult.Score score) {
        return "%s %d/%d (%s overs)".formatted(score.shortName(), score.runs(), score.wickets(), score.overs());
    }

    private static String batting(BatterLine line) {
        return "%s has %d off %d balls with %s and %s, a strike rate of %s, and is %s".formatted(line.name(),
                line.runs(), line.balls(), count(line.fours(), "four"), count(line.sixes(), "six"),
                rate(line.strikeRate()), line.out() ? "out: " + line.dismissal() : "not out");
    }

    private static String bowling(BowlerLine line) {
        return "%s has bowled %s for %s and %s, an economy of %s".formatted(line.name(), overs(line.balls()),
                count(line.runs(), "run"), count(line.wickets(), "wicket"), rate(line.economy()));
    }

    private static Findings extras(Question question, Match match) {
        // "Extras conceded by Australia" are the ones that India received.
        boolean bowlingSide = question.mentions("concede", "conceded", "give", "gave", "given", "bowl", "bowled");
        return Findings.of((bowlingSide ? bowlingInnings(question, match) : battingInnings(question, match)).stream()
                .map(innings -> extras(match, innings)).toList());
    }

    private static Findings boundaries(Question question, Match match) {
        List<Innings> chosen = battingInnings(question, match);
        List<String> facts = new ArrayList<>();
        if (question.mentions("who", "whose", "batter", "batsman", "player")) {
            boolean onlySixes = question.mentions("six", "sixes", "6s") && !question.mentions("four", "fours", "4s");
            boolean onlyFours = question.mentions("four", "fours", "4s") && !question.mentions("six", "sixes", "6s");
            if (!onlyFours) {
                mostHit(chosen, BatterLine::sixes, "sixes").ifPresent(facts::add);
            }
            if (!onlySixes) {
                mostHit(chosen, BatterLine::fours, "fours").ifPresent(facts::add);
            }
        }
        chosen.forEach(innings -> facts.add(boundaries(match, innings)));
        return Findings.of(facts);
    }

    private static Optional<String> mostHit(List<Innings> innings, ToIntFunction<BatterLine> hits, String noun) {
        List<BatterLine> batters = innings.stream().flatMap(each -> each.getBatting().stream()).toList();
        int most = batters.stream().mapToInt(hits).max().orElse(0);
        if (most == 0) {
            return Optional.empty();
        }
        String leaders = batters.stream().filter(line -> hits.applyAsInt(line) == most).map(BatterLine::name)
                .collect(Collectors.joining(" and "));
        return Optional.of("The most %s are by %s, with %d".formatted(noun, leaders, most));
    }

    private static String extras(Match match, Innings innings) {
        Extras extras = innings.getExtras();
        return "%s have received %s: %s, %s, %s and %s".formatted(battingTeam(match, innings).name(),
                count(extras.total(), "extra"), count(extras.wides(), "wide"), count(extras.noBalls(), "no-ball"),
                count(extras.byes(), "bye"), count(extras.legByes(), "leg bye"));
    }

    private static String boundaries(Match match, Innings innings) {
        return "%s have hit %s and %s".formatted(battingTeam(match, innings).name(),
                count(innings.getBatting().stream().mapToInt(BatterLine::fours).sum(), "four"),
                count(innings.getBatting().stream().mapToInt(BatterLine::sixes).sum(), "six"));
    }

    private static String lineUp(Team team) {
        return "%s: %s".formatted(team.name(),
                team.players().stream().map(Player::name).collect(Collectors.joining(", ")));
    }

    private static List<Team> teams(Question question, Match match) {
        return match.getTeams().stream()
                .filter(team -> question.teamId() == null || question.teamId().equals(team.id())).toList();
    }

    /** Innings the question is about, seen from the batting side. */
    private static List<Innings> battingInnings(Question question, Match match) {
        return match.getInnings().stream()
                .filter(innings -> question.innings() == null || question.innings() == innings.getNumber())
                .filter(innings -> question.teamId() == null || question.teamId().equals(innings.getBattingTeamId()))
                .toList();
    }

    private static List<Innings> bowlingInnings(Question question, Match match) {
        return match.getInnings().stream()
                .filter(innings -> question.innings() == null || question.innings() == innings.getNumber())
                .filter(innings -> question.teamId() == null || question.teamId().equals(innings.getBowlingTeamId()))
                .toList();
    }

    private static Team battingTeam(Match match, Innings innings) {
        return match.team(innings.getBattingTeamId());
    }

    private static List<String> append(List<String> first, List<String> second) {
        List<String> all = new ArrayList<>(first);
        all.addAll(second);
        return all;
    }

    private static String possessive(String name) {
        return name + "'s";
    }

    private static String rate(double value) {
        return String.format(Locale.ROOT, "%.2f", value);
    }

    private static String overs(int legalBalls) {
        String written = Overs.format(legalBalls);
        return written + (written.equals("1") ? " over" : " overs");
    }

    private static String count(int number, String noun) {
        String plural = noun.endsWith("x") || noun.endsWith("ch") ? noun + "es" : noun + "s";
        return number + " " + (number == 1 ? noun : plural);
    }
}
