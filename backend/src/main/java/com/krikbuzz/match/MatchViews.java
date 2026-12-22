package com.krikbuzz.match;

import java.util.List;
import java.util.Optional;

/** JSON shapes of the match endpoints. */
public final class MatchViews {

    private MatchViews() {
    }

    public record MatchList(List<Summary> matches) {
    }

    public record Summary(
            String id,
            String title,
            String format,
            String venue,
            MatchStatus status,
            int cycle,
            List<TeamScore> teams,
            String summary,
            long lastSeq) {

        public static Summary of(Match match) {
            return new Summary(match.getId(), match.getTitle(), match.getFormat(), match.getVenue(),
                    match.getStatus(), match.getCycle(),
                    match.getTeams().stream().map(team -> TeamScore.of(match, team)).toList(),
                    match.getCurrentScore().summary(), match.getLastSeq());
        }
    }

    /** {@code runs}, {@code wickets} and {@code overs} are null until the team has batted. */
    public record TeamScore(String id, String name, String shortName, Integer runs, Integer wickets, String overs) {

        static TeamScore of(Match match, Team team) {
            Optional<Innings> innings = match.getInnings().stream()
                    .filter(candidate -> candidate.getBattingTeamId().equals(team.id()))
                    .findFirst();
            return new TeamScore(team.id(), team.name(), team.shortName(),
                    innings.map(Innings::getRuns).orElse(null),
                    innings.map(Innings::getWickets).orElse(null),
                    innings.map(batted -> Overs.format(batted.getLegalBalls())).orElse(null));
        }
    }

    /**
     * Everything the match centre needs to draw itself. {@code lastSeq} is the ball this snapshot is current to, so a
     * client asks for the balls after it and is up to date, even when the snapshot came from a cache.
     */
    public record Detail(
            String id,
            String title,
            String format,
            String venue,
            int oversPerInnings,
            MatchStatus status,
            int cycle,
            List<Team> teams,
            Toss toss,
            List<InningsCard> innings,
            LiveScore currentScore,
            UpcomingOver upcomingOver,
            String result,
            long lastSeq,
            long cycleStartSeq,
            List<PastResult> recentResults) {

        public static Detail of(Match match) {
            return new Detail(match.getId(), match.getTitle(), match.getFormat(), match.getVenue(),
                    match.getOversPerInnings(), match.getStatus(), match.getCycle(), match.getTeams(), match.getToss(),
                    match.getInnings().stream().map(InningsCard::of).toList(), match.getCurrentScore(),
                    match.upcomingOver().orElse(null), match.getResult(), match.getLastSeq(),
                    match.getCycleStartSeq(), match.getRecentResults());
        }
    }

    public record InningsCard(
            int number,
            String battingTeamId,
            String bowlingTeamId,
            Integer target,
            int runs,
            int wickets,
            int legalBalls,
            String overs,
            double runRate,
            Extras extras,
            List<BatterLine> batting,
            List<BowlerLine> bowling,
            List<Partnership> partnerships,
            List<FallOfWicket> fallOfWickets,
            List<OverSummary> overSummaries,
            boolean complete) {

        static InningsCard of(Innings innings) {
            return new InningsCard(innings.getNumber(), innings.getBattingTeamId(), innings.getBowlingTeamId(),
                    innings.getTarget(), innings.getRuns(), innings.getWickets(), innings.getLegalBalls(),
                    Overs.format(innings.getLegalBalls()), Overs.rate(innings.getRuns(), innings.getLegalBalls()),
                    innings.getExtras(), innings.getBatting(), innings.getBowling(), innings.getPartnerships(),
                    innings.getFallOfWickets(), innings.getOvers(), innings.isComplete());
        }
    }
}
