import { describe, expect, it } from 'vitest';
import { applyBall, battingTeam, currentInnings, openOvers, teamOf } from './matchState';
import { ball, CYCLE, innings, liveScore, match } from './testMatch';
import type { Partnership } from './types';

const stand: Partnership = {
  wicket: 1,
  batter1: 'R Sharma',
  batter1Runs: 20,
  batter1Balls: 10,
  batter2: 'V Kohli',
  batter2Runs: 30,
  batter2Balls: 12,
  runs: 55,
  balls: 22,
  unbroken: true,
};

describe('applyBall', () => {
  it('carries the score of the ball into the match', () => {
    const match0 = match({ lastSeq: 40 });
    const score = liveScore({ runs: 47, overs: '7.5', legalBalls: 43, runRate: 6.4 });

    const after = applyBall(match0, ball(41, score));

    expect(after!.lastSeq).toBe(41);
    expect(after!.currentScore.runs).toBe(47);
    expect(after!.innings[0]!.runs).toBe(47);
    expect(after!.innings[0]!.overs).toBe('7.5');
    expect(after!.status).toBe('LIVE');
    expect(after!.result).toBeNull();
  });

  it('marks the innings complete when the ball ends it', () => {
    const after = applyBall(
      match({ lastSeq: 40 }),
      ball(41, liveScore({ status: 'COMPLETED', summary: 'India won by 5 wickets' })),
    );

    expect(after!.innings[0]!.complete).toBe(true);
    expect(after!.result).toBe('India won by 5 wickets');
    expect(after!.status).toBe('COMPLETED');
  });

  it('keeps the partnership the wicket ended, and the fall of wicket', () => {
    const fall = { wicket: 1, playerId: 'ind-1', name: 'R Sharma', score: 55, overs: '9.1' };
    const after = applyBall(
      match({ lastSeq: 40 }),
      ball(41, liveScore({ wickets: 1 }), {
        isWicket: true,
        label: 'W',
        wicket: { batter: { ...stand, ...{ playerId: 'ind-1' } } as never, fall, partnership: stand },
      }),
    );

    expect(after!.innings[0]!.partnerships.map((each) => each.wicket)).toEqual([1]);
    expect(after!.innings[0]!.partnerships[0]!.runs).toBe(55);
    expect(after!.innings[0]!.fallOfWickets).toEqual([fall]);
  });

  it('refuses a ball that is not the next one', () => {
    const match0 = match({ lastSeq: 40 });
    expect(applyBall(match0, ball(42, liveScore()))).toBeNull();
    expect(applyBall(match0, ball(40, liveScore()))).toBeNull();
  });

  it('refuses a ball of another game or a new innings it does not know', () => {
    const match0 = match({ lastSeq: 40 });
    expect(applyBall(match0, ball(41, liveScore(), { cycle: CYCLE + 1 }))).toBeNull();
    expect(applyBall(match0, ball(41, liveScore({ innings: 2 }), { innings: 2 }))).toBeNull();
  });

  it('replaces the summary of an over it already has, and keeps the rest', () => {
    const half = { over: 2, bowler: 'P Cummins', bowlerId: 'aus-11', runs: 4, conceded: 4, wickets: 0, score: 30, wicketsDown: 0, deliveries: ['1'], finished: false };
    const match0 = match({
      lastSeq: 40,
      currentScore: liveScore({ legalBalls: 13, currentOver: { ...half, deliveries: ['1'] } }),
      innings: [innings({ overSummaries: [{ over: 1, bowler: 'M Starc', bowlerId: 'aus-9', runs: 7, conceded: 7, wickets: 1, score: 26, wicketsDown: 1, deliveries: ['4', 'W'], finished: true }] })],
    });
    const full = { ...half, runs: 9, deliveries: ['1', '4'], finished: true };

    const after = applyBall(match0, ball(41, liveScore({ legalBalls: 14, currentOver: full })));

    expect(after!.innings[0]!.overSummaries.map((each) => each.over)).toEqual([1, 2]);
    expect(after!.innings[0]!.overSummaries[1]!.runs).toBe(9);
  });
});

describe('openOvers', () => {
  it('closes an over with its first delivery, even a wide', () => {
    const wide = { over: 0, bowler: 'M Starc', bowlerId: 'aus-9', runs: 1, conceded: 1, wickets: 0, score: 1, wicketsDown: 0, deliveries: ['wd'], finished: false };
    const match0 = match({
      lastSeq: 40,
      currentScore: liveScore({ legalBalls: 0, currentOver: wide }),
      innings: [innings({ legalBalls: 0 })],
    });

    expect(openOvers(match0, 2)).toEqual([
      { innings: 1, over: 1 },
      { innings: 1, over: 2 },
    ]);
  });

  it('offers the over in progress only before its first ball', () => {
    const noBallYet = match({ lastSeq: 40, currentScore: liveScore({ legalBalls: 6 }), innings: [innings({ legalBalls: 6 })] });
    expect(openOvers(noBallYet, 1)).toEqual([{ innings: 1, over: 1 }]);
  });

  it('runs on into the next innings and stops when the match is over', () => {
    const breakTime = match({
      status: 'INNINGS_BREAK',
      currentScore: liveScore({ status: 'INNINGS_BREAK' }),
      innings: [innings({ number: 1, complete: true })],
    });
    expect(openOvers(breakTime, 2)).toEqual([
      { innings: 2, over: 0 },
      { innings: 2, over: 1 },
    ]);

    const done = match({ status: 'COMPLETED', currentScore: liveScore({ status: 'COMPLETED' }) });
    expect(openOvers(done, 5)).toEqual([]);
  });
});

describe('teams and innings', () => {
  const match0 = match({
    innings: [innings({ number: 1, battingTeamId: 'ind', bowlingTeamId: 'aus' })],
  });

  it('knows the batting side of an innings that has not begun', () => {
    expect(teamOf(match0, 'aus').shortName).toBe('AUS');
    expect(battingTeam(match0, 1).id).toBe('ind');
    expect(battingTeam(match0, 2).id).toBe('aus');
  });

  it('reads the scorecard of the innings being played', () => {
    expect(currentInnings(match0).number).toBe(1);
    expect(currentInnings({ ...match0, innings: [match0.innings[0]!, innings({ number: 2, battingTeamId: 'aus', bowlingTeamId: 'ind' })] }).number).toBe(2);
  });
});
