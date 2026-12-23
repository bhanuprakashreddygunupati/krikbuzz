/**
 * The numbers behind the match analysis panels: where the runs came from, and how each over compares between the
 * innings. Pure functions over the innings JSON so they can be tested without a browser.
 */

import type { Innings } from './types';

export interface OverStat {
  over: number;
  /** Team runs in the over, extras included. */
  runs: number;
  /** Runs charged to the bowler. */
  conceded: number;
  wickets: number;
}

/** The per-over strip of one innings, in the order the API keeps it. */
export function overStats(innings: Pick<Innings, 'overSummaries'>): OverStat[] {
  return innings.overSummaries.map(({ over, runs, conceded, wickets }) => ({ over, runs, conceded, wickets }));
}

export interface SourceSlice {
  key: 'fours' | 'sixes' | 'running' | 'extras';
  label: string;
  runs: number;
}

/**
 * Where the runs came from across the innings given: boundaries, runs by running, and extras. Everything the batters
 * did not hit for four or six and the fielders did not concede as extras was run between the wickets.
 */
export function runSources(inningsList: Pick<Innings, 'runs' | 'batting' | 'extras'>[]): SourceSlice[] {
  let fours = 0;
  let sixes = 0;
  let extras = 0;
  let total = 0;
  for (const innings of inningsList) {
    total += innings.runs;
    extras += innings.extras.total;
    for (const batter of innings.batting) {
      fours += batter.fours;
      sixes += batter.sixes;
    }
  }
  const running = Math.max(0, total - fours * 4 - sixes * 6 - extras);
  return [
    { key: 'fours', label: 'Fours', runs: fours * 4 },
    { key: 'sixes', label: 'Sixes', runs: sixes * 6 },
    { key: 'running', label: 'Running', runs: running },
    { key: 'extras', label: 'Extras', runs: extras },
  ];
}

/** Smallest height of the scale, so a quiet over does not look like a run feast. */
const MIN_SCALE = 14;

export function chartMax(values: number[], floor = MIN_SCALE): number {
  return Math.max(floor, ...values);
}

export interface LineGeometry {
  /** Points of the line, ready for an SVG polyline. */
  polyline: string;
  /** One dot per sample, for the markers on the line. */
  dots: { x: number; y: number }[];
}

/**
 * Places `values` along a box of `width × height`: zero at the floor and `max` at the ceiling. Samples sit in the
 * middle of their own column, and `slots` keeps two innings on the same over scale even when one has bowled more
 * overs than the other.
 */
export function lineGeometry(values: number[], max: number, width: number, height: number, slots = values.length): LineGeometry {
  const step = width / Math.max(1, slots);
  const dots = values.map((value, index) => {
    const y = Math.min(height, Math.max(0, height - (value / Math.max(1, max)) * height));
    return {
      x: Math.round((index + 0.5) * step * 100) / 100,
      y: Math.round(y * 100) / 100,
    };
  });
  return { polyline: dots.map((dot) => `${dot.x},${dot.y}`).join(' '), dots };
}
