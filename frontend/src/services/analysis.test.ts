import { describe, expect, it } from 'vitest';
import { chartMax, lineGeometry, overStats, runSources } from './analysis';
import type { BatterLine, Extras, Innings } from './types';

function batter(fours: number, sixes: number): BatterLine {
  return {
    playerId: 'p', name: 'P', position: 1, runs: fours * 4 + sixes * 6, balls: 10,
    fours, sixes, out: false, dismissal: 'not out', strikeRate: 100,
  };
}

function extras(total: number): Extras {
  return { wides: 0, noBalls: 0, byes: 0, legByes: 0, total };
}

function innings(runs: number, batting: BatterLine[], extraTotal = 0): Pick<Innings, 'runs' | 'batting' | 'extras'> {
  return { runs, batting, extras: extras(extraTotal) };
}

describe('run sources', () => {
  it('splits boundaries, running and extras', () => {
    const slices = runSources([innings(100, [batter(3, 2)], 6)]);
    // 3 fours = 12, 2 sixes = 12, extras 6, the other 70 was run
    expect(slices.map((slice) => slice.runs)).toEqual([12, 12, 70, 6]);
  });

  it('adds the innings of the match together', () => {
    const slices = runSources([innings(50, [batter(1, 0)], 2), innings(60, [batter(0, 1)], 0)]);
    expect(slices.map((slice) => slice.runs)).toEqual([4, 6, 98, 2]);
  });

  it('never reports negative running when the books look odd', () => {
    const slices = runSources([innings(10, [batter(4, 0)], 0)]);
    expect(slices.map((slice) => slice.runs)).toEqual([16, 0, 0, 0]);
    expect(slices.reduce((sum, slice) => sum + slice.runs, 0)).toBeGreaterThanOrEqual(0);
  });
});

describe('over stats', () => {
  it('reads the batting and bowling numbers of every over', () => {
    const stats = overStats({
      overSummaries: [
        { over: 0, bowler: 'J Hazlewood', bowlerId: 'aus-11', runs: 9, conceded: 7, wickets: 1, score: 9, wicketsDown: 1, deliveries: ['4', 'wd', 'W'], finished: true },
        { over: 1, bowler: 'M Starc', bowlerId: 'aus-9', runs: 4, conceded: 4, wickets: 0, score: 13, wicketsDown: 1, deliveries: ['0', '4'], finished: true },
      ],
    });
    expect(stats).toEqual([
      { over: 0, runs: 9, conceded: 7, wickets: 1 },
      { over: 1, runs: 4, conceded: 4, wickets: 0 },
    ]);
  });
});

describe('chart scale', () => {
  it('keeps a quiet start looking quiet without flattening it', () => {
    expect(chartMax([2, 3, 4])).toBe(14);
    expect(chartMax([2, 22, 4])).toBe(22);
  });
});

describe('line geometry', () => {
  it('spreads the samples across the box with the ceiling at the top', () => {
    const { polyline, dots } = lineGeometry([0, 14], 14, 200, 100);
    expect(dots).toEqual([{ x: 50, y: 100 }, { x: 150, y: 0 }]);
    expect(polyline).toBe('50,100 150,0');
  });

  it('keeps values above the ceiling inside the box', () => {
    const { dots } = lineGeometry([28], 14, 100, 100);
    expect(dots[0]!.y).toBe(0);
  });
});
