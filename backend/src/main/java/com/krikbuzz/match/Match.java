package com.krikbuzz.match;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.Version;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Current state of a match.
 *
 * <p>The {@code balls} collection is the source of truth; this document is the state after ball {@link #lastSeq}.
 * The demo match keeps the same id for ever, so each new game played under it gets the next {@link #cycle}.
 * Sequence numbers carry on across cycles, which keeps a client's {@code since} cursor valid.
 */
@Document("matches")
public class Match {

    private static final int REMEMBERED_RESULTS = 5;

    @Id
    private String id;
    @Version
    private Long version;
    private String title;
    private String format;
    private String venue;
    private int oversPerInnings;
    private MatchStatus status;
    private int cycle;
    private List<Team> teams = new ArrayList<>();
    private Toss toss;
    private List<Innings> innings = new ArrayList<>();
    private LiveScore currentScore;
    private String result;
    private long lastSeq;
    private long cycleStartSeq;
    private List<PastResult> recentResults = new ArrayList<>();
    private Instant updatedAt;

    Match() {
    }

    public Match(String id, String title, String format, String venue, int oversPerInnings, List<Team> teams) {
        this.id = id;
        this.title = title;
        this.format = format;
        this.venue = venue;
        this.oversPerInnings = oversPerInnings;
        this.teams = new ArrayList<>(teams);
    }

    void begin(Toss toss, Innings first) {
        this.cycle++;
        this.cycleStartSeq = lastSeq;
        this.status = MatchStatus.LIVE;
        this.toss = toss;
        this.innings = new ArrayList<>(List.of(first));
        this.result = null;
    }

    void beginInnings(Innings next) {
        this.innings.add(next);
        this.status = MatchStatus.LIVE;
    }

    void breakForInnings() {
        this.status = MatchStatus.INNINGS_BREAK;
    }

    void finish(String result) {
        this.status = MatchStatus.COMPLETED;
        this.result = result;
    }

    void remember(PastResult past) {
        recentResults.addFirst(past);
        while (recentResults.size() > REMEMBERED_RESULTS) {
            recentResults.removeLast();
        }
    }

    void setCurrentScore(LiveScore currentScore) {
        this.currentScore = currentScore;
    }

    /** Records that the state now includes the ball with this sequence number. */
    public void advanceTo(long seq, Instant at) {
        if (seq != lastSeq + 1) {
            throw new IllegalStateException("Expected ball %d but got %d".formatted(lastSeq + 1, seq));
        }
        this.lastSeq = seq;
        this.updatedAt = at;
    }

    public Team team(String teamId) {
        return teams.stream()
                .filter(team -> team.id().equals(teamId))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown team " + teamId));
    }

    public Team opponentOf(String teamId) {
        return teams.stream()
                .filter(team -> !team.id().equals(teamId))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown team " + teamId));
    }

    public Innings currentInnings() {
        return innings.getLast();
    }

    /**
     * The next over that has not started, which is the one fans are asked to predict. An over starts with its first
     * delivery, even if that delivery is a wide. Empty after the last over of an innings has begun and once the
     * match is finished.
     */
    public Optional<UpcomingOver> upcomingOver() {
        return switch (status) {
            case COMPLETED -> Optional.empty();
            case INNINGS_BREAK -> Optional.of(new UpcomingOver(currentInnings().getNumber() + 1, 0));
            case LIVE -> {
                Innings current = currentInnings();
                int over = current.getLegalBalls() / Overs.BALLS_PER_OVER + (current.isOverInProgress() ? 1 : 0);
                yield over < oversPerInnings
                        ? Optional.of(new UpcomingOver(current.getNumber(), over))
                        : Optional.empty();
            }
        };
    }

    /** Whether the first delivery of this over has been bowled in the current game. */
    public boolean hasStarted(int inningsNumber, int over) {
        return innings.stream()
                .filter(candidate -> candidate.getNumber() == inningsNumber)
                .anyMatch(candidate -> candidate.isComplete() || candidate.over(over).isPresent());
    }

    public int ballsPerInnings() {
        return oversPerInnings * Overs.BALLS_PER_OVER;
    }

    /** In a 20-over game a bowler may bowl at most four overs. */
    public int maxOversPerBowler() {
        return Math.max(1, (int) Math.ceil(oversPerInnings / 5.0));
    }

    public String getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getFormat() {
        return format;
    }

    public String getVenue() {
        return venue;
    }

    public int getOversPerInnings() {
        return oversPerInnings;
    }

    public MatchStatus getStatus() {
        return status;
    }

    public int getCycle() {
        return cycle;
    }

    public List<Team> getTeams() {
        return teams;
    }

    public Toss getToss() {
        return toss;
    }

    public List<Innings> getInnings() {
        return innings;
    }

    public LiveScore getCurrentScore() {
        return currentScore;
    }

    public String getResult() {
        return result;
    }

    public long getLastSeq() {
        return lastSeq;
    }

    public long getCycleStartSeq() {
        return cycleStartSeq;
    }

    public List<PastResult> getRecentResults() {
        return recentResults;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
