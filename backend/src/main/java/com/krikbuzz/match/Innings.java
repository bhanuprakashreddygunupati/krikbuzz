package com.krikbuzz.match;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Running state of one innings. Only {@link MatchEngine} changes it. */
public class Innings {

    private int number;
    private String battingTeamId;
    private String bowlingTeamId;
    private Integer target;
    private int runs;
    private int wickets;
    private int legalBalls;
    private Extras extras = Extras.NONE;
    private List<BatterLine> batting = new ArrayList<>();
    private List<BowlerLine> bowling = new ArrayList<>();
    private List<Partnership> partnerships = new ArrayList<>();
    private List<FallOfWicket> fallOfWickets = new ArrayList<>();
    private List<OverSummary> overs = new ArrayList<>();
    private String strikerId;
    private String nonStrikerId;
    private String bowlerId;
    private boolean freeHit;
    private boolean complete;

    Innings() {
    }

    Innings(int number, Team batting, Team bowling, Integer target) {
        this.number = number;
        this.battingTeamId = batting.id();
        this.bowlingTeamId = bowling.id();
        this.target = target;
        BatterLine striker = arrive(batting.players().get(0));
        BatterLine nonStriker = arrive(batting.players().get(1));
        this.strikerId = striker.playerId();
        this.nonStrikerId = nonStriker.playerId();
        this.partnerships.add(Partnership.between(1, striker, nonStriker));
    }

    BatterLine arrive(Player player) {
        BatterLine line = BatterLine.arriving(player, batting.size() + 1);
        batting.add(line);
        return line;
    }

    void updateBatter(BatterLine line) {
        batting.set(line.position() - 1, line);
    }

    void updateBowler(BowlerLine line) {
        for (int i = 0; i < bowling.size(); i++) {
            if (bowling.get(i).playerId().equals(line.playerId())) {
                bowling.set(i, line);
                return;
            }
        }
        bowling.add(line);
    }

    void startOver(Player bowler) {
        overs.add(OverSummary.starting(legalBalls / Overs.BALLS_PER_OVER, bowler, runs, wickets));
        bowlerId = bowler.id();
        if (bowlerLine(bowler.id()).isEmpty()) {
            bowling.add(BowlerLine.starting(bowler));
        }
    }

    void updateOver(OverSummary over) {
        overs.set(overs.size() - 1, over);
    }

    void updatePartnership(Partnership partnership) {
        partnerships.set(partnerships.size() - 1, partnership);
    }

    void startPartnership(Partnership partnership) {
        partnerships.add(partnership);
    }

    void addFallOfWicket(FallOfWicket fall) {
        fallOfWickets.add(fall);
    }

    void score(Delivery delivery) {
        runs += delivery.totalRuns();
        extras = extras.plus(delivery);
        if (delivery.isLegal()) {
            legalBalls++;
        }
        if (delivery.wicket() != null) {
            wickets++;
        }
    }

    void swapEnds() {
        String previousStriker = strikerId;
        strikerId = nonStrikerId;
        nonStrikerId = previousStriker;
    }

    void setBatters(String striker, String nonStriker) {
        this.strikerId = striker;
        this.nonStrikerId = nonStriker;
    }

    void setFreeHit(boolean freeHit) {
        this.freeHit = freeHit;
    }

    void complete() {
        this.complete = true;
    }

    /** True from the first ball of an over, even an illegal one, until the over is finished. */
    public boolean isOverInProgress() {
        return !overs.isEmpty() && !overs.getLast().finished();
    }

    public Optional<OverSummary> latestOver() {
        return overs.isEmpty() ? Optional.empty() : Optional.of(overs.getLast());
    }

    public Optional<OverSummary> over(int index) {
        return overs.stream().filter(over -> over.over() == index).findFirst();
    }

    public Optional<BatterLine> batterLine(String playerId) {
        return batting.stream().filter(line -> line.playerId().equals(playerId)).findFirst();
    }

    public Optional<BowlerLine> bowlerLine(String playerId) {
        return bowling.stream().filter(line -> line.playerId().equals(playerId)).findFirst();
    }

    public Optional<Partnership> currentPartnership() {
        return partnerships.isEmpty() ? Optional.empty() : Optional.of(partnerships.getLast());
    }

    public int getNumber() {
        return number;
    }

    public String getBattingTeamId() {
        return battingTeamId;
    }

    public String getBowlingTeamId() {
        return bowlingTeamId;
    }

    public Integer getTarget() {
        return target;
    }

    public int getRuns() {
        return runs;
    }

    public int getWickets() {
        return wickets;
    }

    public int getLegalBalls() {
        return legalBalls;
    }

    public Extras getExtras() {
        return extras;
    }

    public List<BatterLine> getBatting() {
        return batting;
    }

    public List<BowlerLine> getBowling() {
        return bowling;
    }

    public List<Partnership> getPartnerships() {
        return partnerships;
    }

    public List<FallOfWicket> getFallOfWickets() {
        return fallOfWickets;
    }

    public List<OverSummary> getOvers() {
        return overs;
    }

    public String getStrikerId() {
        return strikerId;
    }

    public String getNonStrikerId() {
        return nonStrikerId;
    }

    public String getBowlerId() {
        return bowlerId;
    }

    public boolean isFreeHit() {
        return freeHit;
    }

    public boolean isComplete() {
        return complete;
    }
}
