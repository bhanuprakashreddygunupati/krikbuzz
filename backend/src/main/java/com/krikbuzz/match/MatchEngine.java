package com.krikbuzz.match;

import java.util.List;
import org.springframework.stereotype.Component;

/**
 * The rules of the game. The engine does no I/O and uses no randomness: the same state and the same delivery always
 * give the same new state.
 */
@Component
public class MatchEngine {

    /** Starts the next game under this match id. */
    public void begin(Match match, Toss toss) {
        if (match.getStatus() == MatchStatus.COMPLETED) {
            match.remember(pastResult(match));
        }
        Team winner = match.team(toss.winnerId());
        Team battingFirst = toss.decision() == Toss.Decision.BAT ? winner : match.opponentOf(winner.id());
        match.begin(toss, new Innings(1, battingFirst, match.opponentOf(battingFirst.id()), null));
        match.setCurrentScore(scoreOf(match));
    }

    public void beginSecondInnings(Match match) {
        if (match.getStatus() != MatchStatus.INNINGS_BREAK) {
            throw new IllegalStateException("The second innings can only start from the innings break");
        }
        Innings first = match.currentInnings();
        match.beginInnings(new Innings(2, match.team(first.getBowlingTeamId()), match.team(first.getBattingTeamId()),
                first.getRuns() + 1));
        match.setCurrentScore(scoreOf(match));
    }

    /** Bowlers who may bowl the next over: not two in a row, and nobody beyond the per-bowler limit. */
    public List<Player> eligibleBowlers(Match match) {
        Innings innings = match.currentInnings();
        int maxBalls = match.maxOversPerBowler() * Overs.BALLS_PER_OVER;
        return match.team(innings.getBowlingTeamId()).players().stream()
                .filter(Player::bowls)
                .filter(player -> !player.id().equals(innings.getBowlerId()))
                .filter(player -> innings.bowlerLine(player.id()).map(BowlerLine::balls).orElse(0) < maxBalls)
                .toList();
    }

    /** Scores one delivery and moves the match on. */
    public DeliveryResult apply(Match match, Delivery delivery) {
        if (match.getStatus() != MatchStatus.LIVE) {
            throw new MatchNotInPlayException(match);
        }
        Innings innings = match.currentInnings();
        Team batting = match.team(innings.getBattingTeamId());
        Team fielding = match.team(innings.getBowlingTeamId());
        requirePossible(delivery, innings.isFreeHit());
        takeOver(match, innings, fielding, delivery.bowlerId());

        int over = innings.getLegalBalls() / Overs.BALLS_PER_OVER;
        int ball = innings.getLegalBalls() % Overs.BALLS_PER_OVER + 1;
        BatterLine striker = batterAt(innings, innings.getStrikerId());

        innings.score(delivery);
        if (delivery.isFaced()) {
            innings.updateBatter(striker.facing(delivery.batRuns()));
        }
        innings.updateBowler(innings.bowlerLine(delivery.bowlerId()).orElseThrow().bowling(delivery));
        innings.updatePartnership(innings.currentPartnership().orElseThrow().plus(delivery, striker.playerId()));
        innings.updateOver(innings.latestOver().orElseThrow().plus(delivery));

        boolean inningsFinished = isFinished(match, innings, batting);
        WicketFall wicket = null;
        if (delivery.wicket() != null) {
            wicket = dismiss(innings, batting, fielding, delivery, inningsFinished);
        } else if (delivery.completedRuns() % 2 == 1) {
            innings.swapEnds();
        }
        innings.setFreeHit(delivery.type() == DeliveryType.NO_BALL
                || innings.isFreeHit() && delivery.type() == DeliveryType.WIDE);

        boolean sixLegalBalls = delivery.isLegal() && innings.getLegalBalls() % Overs.BALLS_PER_OVER == 0;
        if (sixLegalBalls || inningsFinished) {
            finishOver(innings, sixLegalBalls);
        }
        if (inningsFinished) {
            finishInnings(match, innings);
        } else if (sixLegalBalls) {
            innings.swapEnds();
        }

        LiveScore score = scoreOf(match);
        match.setCurrentScore(score);
        String text = describe(fielding.player(delivery.bowlerId()), striker, delivery, wicket);
        return new DeliveryResult(innings.getNumber(), over, ball, striker.playerId(), delivery, wicket, text,
                score, sixLegalBalls || inningsFinished, inningsFinished, match.getStatus() == MatchStatus.COMPLETED);
    }

    private void requirePossible(Delivery delivery, boolean freeHit) {
        Wicket wicket = delivery.wicket();
        if (wicket != null && !wicket.type().possibleOn(delivery.type(), freeHit)) {
            throw new IllegalArgumentException("A batter cannot be out %s on a %s".formatted(
                    wicket.type(), freeHit ? "free hit" : delivery.type()));
        }
    }

    private void takeOver(Match match, Innings innings, Team fielding, String bowlerId) {
        if (innings.isOverInProgress()) {
            if (!bowlerId.equals(innings.getBowlerId())) {
                throw new IllegalArgumentException("The bowler who starts an over has to finish it");
            }
            return;
        }
        if (eligibleBowlers(match).stream().noneMatch(player -> player.id().equals(bowlerId))) {
            throw new IllegalArgumentException(bowlerId + " may not bowl this over");
        }
        innings.startOver(fielding.player(bowlerId));
    }

    private boolean isFinished(Match match, Innings innings, Team batting) {
        return innings.getWickets() >= batting.players().size() - 1
                || innings.getLegalBalls() >= match.ballsPerInnings()
                || innings.getTarget() != null && innings.getRuns() >= innings.getTarget();
    }

    private WicketFall dismiss(Innings innings, Team batting, Team fielding, Delivery delivery, boolean lastBall) {
        Wicket wicket = delivery.wicket();
        boolean runOut = wicket.type() == DismissalType.RUN_OUT;
        // After an even number of completed runs it is the non-striker who is running to the striker's end.
        boolean strikerOut = !runOut || (delivery.completedRuns() % 2 == 0) != wicket.atStrikersEnd();
        String outId = strikerOut ? innings.getStrikerId() : innings.getNonStrikerId();
        String survivorId = strikerOut ? innings.getNonStrikerId() : innings.getStrikerId();

        Player bowler = fielding.player(delivery.bowlerId());
        Player fielder = wicket.fielderId() == null ? null : fielding.player(wicket.fielderId());
        BatterLine out = batterAt(innings, outId).dismissed(howOut(wicket.type(), bowler, fielder));
        FallOfWicket fall = new FallOfWicket(innings.getWickets(), outId, out.name(), innings.getRuns(),
                innings.getLegalBalls());
        innings.updateBatter(out);
        Partnership ended = innings.currentPartnership().orElseThrow().broken();
        innings.updatePartnership(ended);
        innings.addFallOfWicket(fall);

        if (lastBall) {
            innings.setBatters(survivorId, null);
        } else {
            BatterLine next = innings.arrive(batting.players().get(innings.getBatting().size()));
            innings.startPartnership(
                    Partnership.between(innings.getWickets() + 1, batterAt(innings, survivorId), next));
            // The new batter always goes to the end where the wicket fell.
            if (wicket.atStrikersEnd() || !runOut) {
                innings.setBatters(next.playerId(), survivorId);
            } else {
                innings.setBatters(survivorId, next.playerId());
            }
        }
        return new WicketFall(wicket.type(), out, fielder == null ? null : fielder.name(), fall, ended);
    }

    private void finishOver(Innings innings, boolean sixLegalBalls) {
        OverSummary over = innings.latestOver().orElseThrow().finish();
        innings.updateOver(over);
        if (sixLegalBalls && over.conceded() == 0) {
            innings.updateBowler(innings.bowlerLine(over.bowlerId()).orElseThrow().withMaiden());
        }
    }

    private void finishInnings(Match match, Innings innings) {
        innings.complete();
        if (innings.getNumber() == 1) {
            match.breakForInnings();
        } else {
            match.finish(resultOf(match));
        }
    }

    private String resultOf(Match match) {
        Innings first = match.getInnings().get(0);
        Innings second = match.getInnings().get(1);
        if (second.getRuns() > first.getRuns()) {
            Team winner = match.team(second.getBattingTeamId());
            int wicketsLeft = winner.players().size() - 1 - second.getWickets();
            return "%s won by %s".formatted(winner.name(), count(wicketsLeft, "wicket"));
        }
        if (second.getRuns() < first.getRuns()) {
            Team winner = match.team(first.getBattingTeamId());
            return "%s won by %s".formatted(winner.name(), count(first.getRuns() - second.getRuns(), "run"));
        }
        return "Match tied";
    }

    private PastResult pastResult(Match match) {
        List<PastResult.Score> scores = match.getInnings().stream()
                .map(innings -> new PastResult.Score(innings.getBattingTeamId(),
                        match.team(innings.getBattingTeamId()).shortName(),
                        innings.getRuns(), innings.getWickets(), Overs.format(innings.getLegalBalls())))
                .toList();
        return new PastResult(match.getCycle(), match.getResult(), scores, match.getUpdatedAt());
    }

    private LiveScore scoreOf(Match match) {
        Innings innings = match.currentInnings();
        int ballsRemaining = Math.max(0, match.ballsPerInnings() - innings.getLegalBalls());
        Integer runsNeeded = null;
        Double requiredRunRate = null;
        if (innings.getTarget() != null) {
            runsNeeded = Math.max(0, innings.getTarget() - innings.getRuns());
            requiredRunRate = Overs.rate(runsNeeded, ballsRemaining);
        }
        return new LiveScore(
                innings.getNumber(),
                match.getStatus(),
                innings.getBattingTeamId(),
                innings.getBowlingTeamId(),
                innings.getRuns(),
                innings.getWickets(),
                innings.getLegalBalls(),
                Overs.format(innings.getLegalBalls()),
                Overs.rate(innings.getRuns(), innings.getLegalBalls()),
                innings.getTarget(),
                runsNeeded,
                ballsRemaining,
                requiredRunRate,
                innings.getStrikerId() == null ? null : batterAt(innings, innings.getStrikerId()),
                innings.getNonStrikerId() == null ? null : batterAt(innings, innings.getNonStrikerId()),
                innings.getBowlerId() == null ? null : innings.bowlerLine(innings.getBowlerId()).orElse(null),
                innings.currentPartnership().orElse(null),
                innings.getExtras(),
                innings.latestOver().orElse(null),
                innings.isFreeHit(),
                situation(match, innings, runsNeeded, ballsRemaining));
    }

    private String situation(Match match, Innings innings, Integer runsNeeded, int ballsRemaining) {
        return switch (match.getStatus()) {
            case COMPLETED -> match.getResult();
            case INNINGS_BREAK -> "%s need %s to win".formatted(
                    match.team(innings.getBowlingTeamId()).name(), count(innings.getRuns() + 1, "run"));
            case LIVE -> runsNeeded == null
                    ? match.getToss().text()
                    : "%s need %s from %s".formatted(match.team(innings.getBattingTeamId()).name(),
                            count(runsNeeded, "run"), count(ballsRemaining, "ball"));
        };
    }

    private String howOut(DismissalType type, Player bowler, Player fielder) {
        return switch (type) {
            case BOWLED -> "b " + bowler.surname();
            case LBW -> "lbw b " + bowler.surname();
            case HIT_WICKET -> "hit wicket b " + bowler.surname();
            case STUMPED -> "st %s b %s".formatted(surnameOf(fielder), bowler.surname());
            case CAUGHT -> fielder != null && fielder.id().equals(bowler.id())
                    ? "c & b " + bowler.surname()
                    : "c %s b %s".formatted(surnameOf(fielder), bowler.surname());
            case RUN_OUT -> fielder == null ? "run out" : "run out (%s)".formatted(fielder.surname());
        };
    }

    private String surnameOf(Player fielder) {
        return fielder == null ? "sub" : fielder.surname();
    }

    private String describe(Player bowler, BatterLine striker, Delivery delivery, WicketFall wicket) {
        String runs = switch (delivery.type()) {
            case WIDE -> delivery.wides() == 1 ? "wide" : delivery.wides() + " wides";
            case NO_BALL -> delivery.totalRuns() == 1 ? "no ball" : "no ball, " + describeRuns(delivery);
            case LEGAL -> describeRuns(delivery);
        };
        String outcome = runs;
        if (wicket != null) {
            outcome = "OUT! %s %s".formatted(wicket.batter().name(), wicket.batter().dismissal());
            if (delivery.totalRuns() > 0) {
                outcome += ", " + runs;
            }
        }
        return "%s to %s, %s".formatted(bowler.name(), striker.name(), outcome);
    }

    private String describeRuns(Delivery delivery) {
        if (delivery.byes() > 0) {
            return count(delivery.byes(), "bye");
        }
        if (delivery.legByes() > 0) {
            return count(delivery.legByes(), "leg bye");
        }
        return switch (delivery.batRuns()) {
            case 0 -> "no run";
            case 4 -> "FOUR runs";
            case 6 -> "SIX runs";
            default -> count(delivery.batRuns(), "run");
        };
    }

    private static BatterLine batterAt(Innings innings, String playerId) {
        return innings.batterLine(playerId)
                .orElseThrow(() -> new IllegalStateException(playerId + " is not at the crease"));
    }

    private static String count(int number, String noun) {
        return number + " " + noun + (number == 1 ? "" : "s");
    }
}
