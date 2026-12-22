import type { Ball, Innings, Match, OverRef } from './types';

export const BALLS_PER_OVER = 6;

/**
 * The match after a ball. Null when the ball does not follow from this state: one is missing in between, or a new
 * innings or a new game has begun. The caller then needs a fresh snapshot.
 */
export function applyBall(match: Match, ball: Ball): Match | null {
  const innings = match.innings.find((candidate) => candidate.number === ball.innings);
  if (!innings || ball.cycle !== match.cycle || ball.seq !== match.lastSeq + 1) {
    return null;
  }
  const { score, wicket } = ball;
  const updated: Innings = {
    ...innings,
    runs: score.runs,
    wickets: score.wickets,
    legalBalls: score.legalBalls,
    overs: score.overs,
    runRate: score.runRate,
    extras: score.extras,
    batting: put(innings.batting, 'playerId', wicket?.batter, score.striker, score.nonStriker),
    bowling: put(innings.bowling, 'playerId', score.bowler),
    partnerships: put(innings.partnerships, 'wicket', wicket?.partnership, score.partnership),
    fallOfWickets: put(innings.fallOfWickets, 'wicket', wicket?.fall),
    overSummaries: put(innings.overSummaries, 'over', score.currentOver),
    complete: score.status !== 'LIVE',
  };
  return {
    ...match,
    status: score.status,
    innings: match.innings.map((candidate) => (candidate === innings ? updated : candidate)),
    currentScore: score,
    result: score.status === 'COMPLETED' ? score.summary : null,
    lastSeq: ball.seq,
  };
}

/** Replaces the rows with the same key and appends the new ones. */
function put<T, K extends keyof T>(rows: T[], key: K, ...changes: (T | null | undefined)[]): T[] {
  const result = [...rows];
  for (const change of changes) {
    if (change) {
      const index = result.findIndex((row) => row[key] === change[key]);
      result.splice(index < 0 ? result.length : index, 1, change);
    }
  }
  return result;
}

export function currentInnings(match: Match): Innings {
  return match.innings[match.innings.length - 1]!;
}

/**
 * The next overs that can still be predicted. An over closes with its first delivery, even a wide. The server decides;
 * this only saves fans from picking something that will be refused.
 */
export function openOvers(match: Match, count: number): OverRef[] {
  if (match.status === 'COMPLETED') {
    return [];
  }
  const { number, legalBalls } = currentInnings(match);
  const over = match.currentScore.currentOver;
  const next =
    match.status === 'LIVE'
      ? Math.floor(legalBalls / BALLS_PER_OVER) + (over && !over.finished ? 1 : 0)
      : match.oversPerInnings;

  const open: OverRef[] = [];
  for (let innings = number, from = next; innings <= 2; innings++, from = 0) {
    for (let each = from; each < match.oversPerInnings && open.length < count; each++) {
      open.push({ innings, over: each });
    }
  }
  return open;
}

export function teamOf(match: Match, teamId: string) {
  return match.teams.find((team) => team.id === teamId)!;
}

/** The side that bats in an innings, also when that innings has not begun. */
export function battingTeam(match: Match, innings: number) {
  const first = match.innings[0]!;
  return teamOf(match, innings === 1 ? first.battingTeamId : first.bowlingTeamId);
}
