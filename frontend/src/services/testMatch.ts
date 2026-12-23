import type { Ball, BatterLine, CommentaryLine, Innings, LiveScore, Match, Team } from './types';

/** Small builders for the tests: a plausible match and its balls. */

export const CYCLE = 4;

export function team(id: string, name: string, shortName: string): Team {
  return {
    id,
    name,
    shortName,
    players: [{ id: `${id}-1`, name: 'R Sharma', fullName: 'Rohit Sharma', role: 'BATTER' }],
  };
}

export function batter(playerId = 'ind-1', name = 'R Sharma'): BatterLine {
  return {
    playerId,
    name,
    position: 1,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    dismissal: 'not out',
    strikeRate: 0,
  };
}

export function liveScore(overrides: Partial<LiveScore> = {}): LiveScore {
  return {
    innings: 1,
    status: 'LIVE',
    battingTeamId: 'ind',
    bowlingTeamId: 'aus',
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    target: null,
    runsNeeded: null,
    ballsRemaining: 120,
    requiredRunRate: null,
    striker: batter(),
    nonStriker: batter('ind-2', 'V Kohli'),
    bowler: null,
    partnership: null,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    currentOver: null,
    freeHit: false,
    summary: 'India are batting',
    ...overrides,
  };
}

export function innings(overrides: Partial<Innings> = {}): Innings {
  return {
    number: 1,
    battingTeamId: 'ind',
    bowlingTeamId: 'aus',
    target: null,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    batting: [],
    bowling: [],
    partnerships: [],
    fallOfWickets: [],
    overSummaries: [],
    complete: false,
    ...overrides,
  };
}

/** The game at ball `lastSeq`; the next ball of it is `lastSeq + 1`. */
export function match(overrides: Partial<Match> = {}): Match {
  return {
    id: 'demo',
    title: 'India v Australia',
    format: 'T20',
    venue: 'Tirupati',
    oversPerInnings: 20,
    status: 'LIVE',
    cycle: CYCLE,
    teams: [team('ind', 'India', 'IND'), team('aus', 'Australia', 'AUS')],
    innings: [innings()],
    currentScore: liveScore(),
    result: null,
    lastSeq: 0,
    cycleStartSeq: 0,
    recentResults: [],
    ...overrides,
  };
}

export function ball(seq: number, score: LiveScore, overrides: Partial<Ball> = {}): Ball {
  return {
    seq,
    matchId: 'demo',
    cycle: CYCLE,
    innings: score.innings,
    over: 0,
    ball: 1,
    runs: 0,
    batRuns: 0,
    isWicket: false,
    isLegal: true,
    label: '0',
    text: 'no run',
    wicket: null,
    review: null,
    score,
    ...overrides,
  };
}

export function commentary(ballSeq: number, text = 'A ball was bowled.'): CommentaryLine {
  return { ballSeq, text, status: 'FALLBACK' };
}

/** Every promise in the chain has settled and every timer due now has run. */
export async function settled(times = 4): Promise<void> {
  for (let turn = 0; turn < times; turn++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
