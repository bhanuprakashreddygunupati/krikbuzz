/**
 * Player ratings by format. Every player opens with a career rating (seeded for the arena, one number per
 * format) and gains points from each completed match in the record book: runs and milestone bonuses for the
 * bat, wickets and haul bonuses for the ball, a thrift bonus for an economical spell. The board is recomputed
 * from the books every time they change, so it moves the moment a match in that format is over.
 */

import { endedAtMs, type FullRecord, type RecordBattingRow, type RecordBowlingRow } from './matchRecords';

const T20I = 'T20I';
const ODI = 'ODI';
const TEST = 'Test';

export type RatingFormat = typeof T20I | typeof ODI | typeof TEST;
export type PlayerRole = 'Batter' | 'Wicketkeeper' | 'All-rounder' | 'Bowler';

export const RATING_FORMATS: readonly RatingFormat[] = [T20I, ODI, TEST];

const BAT: PlayerRole = 'Batter';
const KEEP: PlayerRole = 'Wicketkeeper';
const ALL: PlayerRole = 'All-rounder';
const BOWL: PlayerRole = 'Bowler';

const FIFTY_BONUS = 8;
const CENTURY_BONUS = 16;
const DUCK_PENALTY = 2;
const WICKET_POINTS = 20;
const FOUR_WICKET_BONUS = 8;
const FIVE_WICKET_BONUS = 16;
const THRIFT_OVERS = 4;
const THRIFT_ECONOMY = 5;
const THRIFT_BONUS = 4;

/** [name, role, T20I, ODI, Test] — the career ratings the books open with, before any of tonight's games. */
type SeedRow = [name: string, role: PlayerRole, t20i: number, odi: number, test: number];

const SEEDS: Readonly<Record<string, readonly SeedRow[]>> = {
  IND: [
    ['R Sharma', BAT, 760, 845, 700],
    ['V Kohli', BAT, 790, 905, 880],
    ['S Yadav', BAT, 845, 640, 520],
    ['R Pant', KEEP, 640, 610, 690],
    ['H Pandya', ALL, 690, 720, 560],
    ['R Jadeja', ALL, 610, 780, 760],
    ['J Bumrah', BOWL, 780, 840, 830],
    ['K Yadav', BOWL, 660, 700, 600],
  ],
  AUS: [
    ['T Head', BAT, 790, 760, 680],
    ['S Smith', BAT, 640, 790, 910],
    ['G Maxwell', ALL, 720, 650, 500],
    ['J Inglis', KEEP, 560, 560, 480],
    ['P Cummins', BOWL, 650, 800, 870],
    ['M Starc', BOWL, 640, 820, 760],
    ['A Zampa', BOWL, 700, 690, 540],
  ],
  NZ: [
    ['K Williamson', BAT, 600, 790, 900],
    ['D Mitchell', BAT, 650, 720, 690],
    ['F Allen', BAT, 720, 640, 510],
    ['G Phillips', KEEP, 700, 640, 560],
    ['M Santner', ALL, 620, 610, 720],
    ['T Boult', BOWL, 640, 760, 850],
    ['M Henry', BOWL, 610, 690, 620],
  ],
  PAK: [
    ['B Azam', BAT, 820, 800, 720],
    ['M Rizwan', KEEP, 700, 610, 530],
    ['F Zaman', BAT, 590, 680, 480],
    ['S Agha', ALL, 660, 540, 470],
    ['S Afridi', BOWL, 720, 690, 580],
    ['H Rauf', BOWL, 740, 560, 430],
  ],
  ENG: [
    ['J Root', BAT, 600, 720, 920],
    ['H Brook', BAT, 640, 650, 780],
    ['J Buttler', KEEP, 720, 780, 600],
    ['B Stokes', ALL, 650, 700, 880],
    ['J Archer', BOWL, 660, 720, 540],
    ['A Rashid', BOWL, 680, 740, 650],
  ],
  SA: [
    ['A Markram', BAT, 700, 690, 760],
    ['Q de Kock', KEEP, 720, 810, 710],
    ['H Klaasen', KEEP, 780, 650, 460],
    ['M Jansen', ALL, 640, 690, 620],
    ['K Rabada', BOWL, 700, 790, 840],
    ['K Maphaka', BOWL, 560, 540, 380],
  ],
  WI: [
    ['S Hope', BAT, 640, 680, 620],
    ['N Pooran', KEEP, 800, 690, 550],
    ['R Powell', BAT, 700, 620, 480],
    ['A Joseph', BOWL, 650, 580, 470],
    ['G Motie', BOWL, 600, 560, 400],
  ],
  SL: [
    ['P Nissanka', BAT, 680, 720, 620],
    ['K Mendis', BAT, 640, 680, 540],
    ['D Shanaka', ALL, 660, 600, 450],
    ['W Hasaranga', ALL, 770, 700, 480],
  ],
};

interface Seed {
  name: string;
  team: string;
  role: PlayerRole;
  base: Record<RatingFormat, number>;
}

const SEED_LIST: readonly Seed[] = Object.entries(SEEDS).flatMap(([team, rows]) =>
  rows.map(([name, role, t20i, odi, test]) => ({ name, team, role, base: { [T20I]: t20i, [ODI]: odi, [TEST]: test } })),
);

export interface RatingRow {
  key: string;
  name: string;
  team: string;
  role: PlayerRole;
  /** Completed matches in this format the player has featured in. */
  matches: number;
  runs: number;
  wickets: number;
  rating: number;
  /** Points won in the latest match of the format, or null when the player was not in it. */
  change: number | null;
}

export interface RatingBoard {
  format: RatingFormat;
  rows: RatingRow[];
  lastMatch: { title: string; result: string; endedAt: string | null } | null;
}

/** Points for one batting line: the runs, a bonus for fifty and hundred, a small penalty for a duck. */
export function battingPoints(row: RecordBattingRow): number {
  const duck = row.out && row.runs === 0 ? -DUCK_PENALTY : 0;
  return row.runs + milestoneBonus(row.runs) + duck;
}

function milestoneBonus(runs: number): number {
  if (runs >= 100) {
    return CENTURY_BONUS;
  }
  return runs >= 50 ? FIFTY_BONUS : 0;
}

function haulBonus(wickets: number): number {
  if (wickets >= 5) {
    return FIVE_WICKET_BONUS;
  }
  return wickets === 4 ? FOUR_WICKET_BONUS : 0;
}

/** Points for one bowling line: a wicket is worth the most, with bonuses for a four-for and a five-for. */
export function bowlingPoints(row: RecordBowlingRow): number {
  const thrifty = Number.parseFloat(row.overs) >= THRIFT_OVERS && row.economy > 0 && row.economy < THRIFT_ECONOMY;
  return row.wickets * WICKET_POINTS + haulBonus(row.wickets) + (thrifty ? THRIFT_BONUS : 0);
}

/** The format a record was played in, however the book spells it — "T20" and "T20I" are the same format. */
export function ratingFormatOf(format: string): RatingFormat | null {
  const spelled = format.trim().toUpperCase();
  if (spelled === 'T20I' || spelled === 'T20') return T20I;
  if (spelled === 'ODI') return ODI;
  if (spelled === 'TEST') return TEST;
  return null;
}

interface Working {
  name: string;
  team: string;
  role: PlayerRole;
  played: Set<string>;
  runs: number;
  wickets: number;
  rating: number;
  lastGame: string | null;
  lastPoints: number;
}

interface Earned {
  points: number;
  runs: number;
  wickets: number;
}

const keyOf = (team: string, name: string) => `${team}|${name}`;

function credit(
  board: Map<string, Working>,
  teamId: string,
  name: string,
  gameId: string,
  fallbackRole: PlayerRole,
  earned: Earned,
): void {
  const team = teamId.toUpperCase();
  const key = keyOf(team, name);
  let player = board.get(key);
  if (!player) {
    // Someone the seeds do not know yet starts from nothing and is ranked by what the books record.
    player = { name, team, role: fallbackRole, played: new Set(), runs: 0, wickets: 0, rating: 0, lastGame: null, lastPoints: 0 };
    board.set(key, player);
  }
  player.played.add(gameId);
  player.runs += earned.runs;
  player.wickets += earned.wickets;
  player.rating += earned.points;
  if (player.lastGame !== gameId) {
    player.lastGame = gameId;
    player.lastPoints = 0;
  }
  player.lastPoints += earned.points;
}

/**
 * The ranked board for one format, read from every game in the books. Games are taken oldest first, so the
 * latest one decides each player's "change"; ties are ordered by name so the table never shuffles on its own.
 */
export function ratingBoard(format: RatingFormat, records: readonly FullRecord[]): RatingBoard {
  const board = new Map<string, Working>();
  for (const seed of SEED_LIST) {
    board.set(keyOf(seed.team, seed.name), {
      name: seed.name, team: seed.team, role: seed.role, played: new Set(), runs: 0, wickets: 0,
      rating: seed.base[format], lastGame: null, lastPoints: 0,
    });
  }

  // A game handed over twice (the built-in book and the server's copy, say) still counts once.
  const seen = new Set<string>();
  const games = records
    .filter((record) => {
      if (seen.has(record.id) || ratingFormatOf(record.format) !== format) {
        return false;
      }
      seen.add(record.id);
      return true;
    })
    .sort((a, b) => endedAtMs(a) - endedAtMs(b));
  for (const game of games) {
    for (const card of game.innings) {
      for (const row of card.batting) {
        credit(board, card.battingTeamId, row.name, game.id, BAT, { points: battingPoints(row), runs: row.runs, wickets: 0 });
      }
      for (const row of card.bowling) {
        credit(board, card.bowlingTeamId, row.name, game.id, BOWL, { points: bowlingPoints(row), runs: 0, wickets: row.wickets });
      }
    }
  }

  const latest = games[games.length - 1];
  const rows: RatingRow[] = [...board].map(([key, player]) => ({
    key,
    name: player.name,
    team: player.team,
    role: player.role,
    matches: player.played.size,
    runs: player.runs,
    wickets: player.wickets,
    rating: player.rating,
    change: latest !== undefined && player.lastGame === latest.id ? player.lastPoints : null,
  }));
  rows.sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));

  return {
    format,
    rows,
    lastMatch: latest ? { title: latest.title, result: latest.result, endedAt: latest.endedAt } : null,
  };
}
