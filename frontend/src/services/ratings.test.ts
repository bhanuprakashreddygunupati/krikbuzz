import { describe, expect, it } from 'vitest';
import { builtinRecords, type FullRecord } from './matchRecords';
import { battingPoints, bowlingPoints, ratingBoard, ratingFormatOf } from './ratings';

const game = (overrides: Partial<FullRecord>): FullRecord => ({ ...builtinRecords()[0]!, ...overrides });

describe('points for a line', () => {
  const bat = (runs: number, out = true) => ({ name: 'X', dismissal: '', runs, balls: 1, fours: 0, sixes: 0, out });
  const bowl = (wickets: number, overs: string, economy: number) => ({ name: 'X', overs, maidens: 0, runs: 0, wickets, economy });

  it('rewards runs, fifties and hundreds, and penalises a duck', () => {
    expect(battingPoints(bat(37))).toBe(37);
    expect(battingPoints(bat(50))).toBe(58);
    expect(battingPoints(bat(100))).toBe(116);
    expect(battingPoints(bat(0))).toBe(-2);
    expect(battingPoints(bat(0, false))).toBe(0);
  });

  it('rewards wickets, hauls and a thrifty spell', () => {
    expect(bowlingPoints(bowl(2, '4.0', 9))).toBe(40);
    expect(bowlingPoints(bowl(4, '4.0', 9))).toBe(88);
    expect(bowlingPoints(bowl(5, '4.0', 9))).toBe(116);
    expect(bowlingPoints(bowl(1, '4.0', 4))).toBe(24);
    expect(bowlingPoints(bowl(1, '2.0', 4))).toBe(20);
  });
});

describe('format names', () => {
  it('treats T20 and T20I as one format and ignores unknown ones', () => {
    expect(ratingFormatOf('T20')).toBe('T20I');
    expect(ratingFormatOf('t20i')).toBe('T20I');
    expect(ratingFormatOf('ODI')).toBe('ODI');
    expect(ratingFormatOf('Test')).toBe('Test');
    expect(ratingFormatOf('The Hundred')).toBeNull();
  });
});

describe('the ratings board', () => {
  it('starts from the seeded ratings and ranks the best first', () => {
    const board = ratingBoard('ODI', []);
    expect(board.rows.length).toBeGreaterThan(40);
    const ratings = board.rows.map((row) => row.rating);
    expect([...ratings].sort((a, b) => b - a)).toEqual(ratings);
    expect(board.lastMatch).toBeNull();
    expect(board.rows.every((row) => row.change === null && row.matches === 0)).toBe(true);
  });

  it('moves a rating when a match in that format ends, and only that format', () => {
    const before = ratingBoard('T20I', []);
    const withGame = ratingBoard('T20I', builtinRecords());
    const headBefore = before.rows.find((row) => row.name === 'T Head');
    const headAfter = withGame.rows.find((row) => row.name === 'T Head');
    expect(headAfter!.matches).toBeGreaterThan(0);
    expect(headAfter!.rating).toBeGreaterThan(headBefore!.rating);
    expect(withGame.lastMatch?.title).toBeTruthy();

    const odiOnly = ratingBoard('Test', builtinRecords());
    expect(odiOnly.rows.every((row) => row.matches === 0)).toBe(true);
  });

  it('shows the change from the latest match only', () => {
    const older = game({ id: 'older', format: 'ODI', endedAt: '2026-12-01T10:00:00Z' });
    const newer = game({ id: 'newer', format: 'ODI', endedAt: '2026-12-02T10:00:00Z' });
    const board = ratingBoard('ODI', [newer, older]);
    const withChange = board.rows.filter((row) => row.change !== null);
    expect(withChange.length).toBeGreaterThan(0);
    expect(board.lastMatch?.endedAt).toBe('2026-12-02T10:00:00Z');
  });

  it('does not count the same game twice when it is handed over twice', () => {
    const once = ratingBoard('T20I', builtinRecords());
    const twice = ratingBoard('T20I', [...builtinRecords(), ...builtinRecords()]);
    expect(twice.rows).toEqual(once.rows);
  });
});
