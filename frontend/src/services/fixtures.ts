/**
 * The demo calendar of upcoming fixtures and a little history, for the home page's "Upcoming Matches" and
 * "Recent Results" cards. The fixtures roll forward from the moment the page loads, so the countdowns always
 * have something to count down to. Pure front-end dressing — the live match and its results come from the API.
 */

export interface FixtureTeam {
  code: string;
  name: string;
}

/** The three corners of the international game the hub keeps schedules for. */
export type FormatKind = 't20' | 'icc' | 'test';

export interface Fixture {
  id: string;
  series: string;
  format: string;
  venue: string;
  startsAt: Date;
  teams: [FixtureTeam, FixtureTeam];
  /** Which format corner this match belongs to. */
  kind?: FormatKind;
  /** Where this match sits in its series, such as "1st T20I" or "Semi-final 1". */
  label?: string;
}

/** A whole series with its complete schedule — every match, when and where. */
export interface SeriesSchedule {
  id: string;
  name: string;
  kind: FormatKind;
  format: string;
  teams: [FixtureTeam, FixtureTeam];
  matches: Fixture[];
}

/** One line of the results book, with everything we know about the match behind it. */
export interface ResultLine {
  id: string;
  title: string;
  result: string;
  format: string;
  scores: [{ code: string; runs: number; wickets: number; overs: string }, { code: string; runs: number; wickets: number; overs: string }];
  /** Where and when it was played, as far as the record knows. */
  venue?: string;
  playedOn?: string;
  /** The names of the day, when the record has them. */
  performers?: { label: string; value: string }[];
  note?: string;
}

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

const INDIA: FixtureTeam = { code: 'IND', name: 'India' };
const AUSTRALIA: FixtureTeam = { code: 'AUS', name: 'Australia' };
const ENGLAND: FixtureTeam = { code: 'ENG', name: 'England' };
const SOUTH_AFRICA: FixtureTeam = { code: 'SA', name: 'South Africa' };
const NEW_ZEALAND: FixtureTeam = { code: 'NZ', name: 'New Zealand' };
const PAKISTAN: FixtureTeam = { code: 'PAK', name: 'Pakistan' };
const WEST_INDIES: FixtureTeam = { code: 'WI', name: 'West Indies' };
const SRI_LANKA: FixtureTeam = { code: 'SL', name: 'Sri Lanka' };

const T20I = 'T20I';
const T20 = 'T20';
const TEST = 'Test';
const ODI = 'ODI';
const FIRST_T20I = '1st T20I';
const SECOND_T20I = '2nd T20I';
const THIRD_T20I = '3rd T20I';
const FIRST_TEST = '1st Test';
const SECOND_TEST = '2nd Test';
const THIRD_TEST = '3rd Test';
const SERIES_IND_ENG = 'India vs England — T20I Series';
const SERIES_AUS_SA = 'Australia vs South Africa — T20I Series';
const SERIES_NZ_PAK = 'New Zealand vs Pakistan — T20I Series';
const SERIES_WI_SL = 'West Indies vs Sri Lanka — T20I Series';
const SERIES_CT = 'ICC Champions Trophy';
const SERIES_T20WC = 'ICC T20 World Cup — Super 8';
const SERIES_BG = 'Border–Gavaskar Trophy — Test Series';
const SERIES_ENG_SA_TEST = 'England vs South Africa — Test Series';
const SERIES_NZ_PAK_TEST = 'New Zealand vs Pakistan — Test Series';

/** Kick-off times: half past seven in the evening a few days out, as in the mockups. */
function at(now: Date, days: number): Date {
  const date = new Date(now.getTime() + days * 24 * HOUR_MS + 8 * HOUR_MS + 12 * MINUTE_MS);
  date.setMinutes(30, 0, 0);
  return date;
}

function match(
  now: Date, id: string, series: string, kind: FormatKind, format: string, label: string, venue: string,
  days: number, teams: [FixtureTeam, FixtureTeam],
): Fixture {
  return { id, series, kind, format, label, venue, startsAt: at(now, days), teams };
}

/**
 * Every series still to come, each with its whole schedule: the T20 bilaterals, the ICC fixtures and the Test
 * series. This is where the format sections of the hub read from.
 */
export function seriesSchedules(now: Date = new Date()): SeriesSchedule[] {
  const indEng: [FixtureTeam, FixtureTeam] = [INDIA, ENGLAND];
  const ausSa: [FixtureTeam, FixtureTeam] = [AUSTRALIA, SOUTH_AFRICA];
  const nzPak: [FixtureTeam, FixtureTeam] = [NEW_ZEALAND, PAKISTAN];
  const wiSl: [FixtureTeam, FixtureTeam] = [WEST_INDIES, SRI_LANKA];
  const indAus: [FixtureTeam, FixtureTeam] = [INDIA, AUSTRALIA];
  const saNz: [FixtureTeam, FixtureTeam] = [SOUTH_AFRICA, NEW_ZEALAND];
  const engWi: [FixtureTeam, FixtureTeam] = [ENGLAND, WEST_INDIES];
  const slAus: [FixtureTeam, FixtureTeam] = [SRI_LANKA, AUSTRALIA];
  const engSa: [FixtureTeam, FixtureTeam] = [ENGLAND, SOUTH_AFRICA];

  return [
    {
      id: 's-ind-eng-t20', name: SERIES_IND_ENG, kind: 't20', format: T20I, teams: indEng,
      matches: [
        match(now, 'fix-ind-eng', SERIES_IND_ENG, 't20', T20I, FIRST_T20I, 'Wankhede Stadium, Mumbai', 1, indEng),
        match(now, 'ind-eng-t20-2', SERIES_IND_ENG, 't20', T20I, SECOND_T20I, 'Chepauk, Chennai', 3, indEng),
        match(now, 'ind-eng-t20-3', SERIES_IND_ENG, 't20', T20I, THIRD_T20I, 'Eden Gardens, Kolkata', 5, indEng),
      ],
    },
    {
      id: 's-aus-sa-t20', name: SERIES_AUS_SA, kind: 't20', format: T20I, teams: ausSa,
      matches: [
        match(now, 'fix-aus-sa', SERIES_AUS_SA, 't20', T20I, FIRST_T20I, 'Melbourne Cricket Ground', 3, ausSa),
        match(now, 'aus-sa-t20-2', SERIES_AUS_SA, 't20', T20I, SECOND_T20I, 'Sydney Cricket Ground', 5, ausSa),
        match(now, 'aus-sa-t20-3', SERIES_AUS_SA, 't20', T20I, THIRD_T20I, 'Adelaide Oval', 7, ausSa),
      ],
    },
    {
      id: 's-nz-pak-t20', name: SERIES_NZ_PAK, kind: 't20', format: T20I, teams: nzPak,
      matches: [
        match(now, 'fix-nz-pak', SERIES_NZ_PAK, 't20', T20I, FIRST_T20I, 'Eden Park, Auckland', 8, nzPak),
        match(now, 'nz-pak-t20-2', SERIES_NZ_PAK, 't20', T20I, SECOND_T20I, 'Seddon Park, Hamilton', 10, nzPak),
      ],
    },
    {
      id: 's-wi-sl-t20', name: SERIES_WI_SL, kind: 't20', format: T20I, teams: wiSl,
      matches: [
        match(now, 'fix-wi-sl', SERIES_WI_SL, 't20', T20I, FIRST_T20I, 'Kensington Oval, Bridgetown', 4, wiSl),
        match(now, 'wi-sl-t20-2', SERIES_WI_SL, 't20', T20I, SECOND_T20I, 'Sabina Park, Kingston', 6, wiSl),
      ],
    },
    {
      id: 's-champions-trophy', name: 'ICC Champions Trophy — Knockouts', kind: 'icc', format: ODI,
      teams: indAus,
      matches: [
        match(now, 'fix-ind-aus', SERIES_CT, 'icc', ODI, 'Semi-final 1', 'Dubai International Stadium', 5, indAus),
        match(now, 'ct-sf2', SERIES_CT, 'icc', ODI, 'Semi-final 2', 'Gaddafi Stadium, Lahore', 6, saNz),
      ],
    },
    {
      id: 's-t20-world-cup', name: SERIES_T20WC, kind: 'icc', format: T20, teams: engWi,
      matches: [
        match(now, 't20wc-1', SERIES_T20WC, 'icc', T20, 'Super 8 · Match 1', 'Narendra Modi Stadium, Ahmedabad', 8, engWi),
        match(now, 't20wc-2', SERIES_T20WC, 'icc', T20, 'Super 8 · Match 2', 'R. Premadasa Stadium, Colombo', 9, slAus),
      ],
    },
    {
      id: 's-border-gavaskar', name: SERIES_BG, kind: 'test', format: TEST,
      teams: indAus,
      matches: [
        match(now, 'fix-ind-aus-test', SERIES_BG, 'test', TEST, FIRST_TEST, 'Perth Stadium', 2, indAus),
        match(now, 'bg-2', SERIES_BG, 'test', TEST, SECOND_TEST, 'Adelaide Oval', 6, indAus),
        match(now, 'bg-3', SERIES_BG, 'test', TEST, THIRD_TEST, 'Melbourne Cricket Ground', 10, indAus),
      ],
    },
    {
      id: 's-eng-sa-test', name: SERIES_ENG_SA_TEST, kind: 'test', format: TEST, teams: engSa,
      matches: [
        match(now, 'fix-eng-sa-test', SERIES_ENG_SA_TEST, 'test', TEST, FIRST_TEST, 'Lord’s, London', 2, engSa),
        match(now, 'eng-sa-test-2', SERIES_ENG_SA_TEST, 'test', TEST, SECOND_TEST, 'Headingley, Leeds', 4, engSa),
        match(now, 'eng-sa-test-3', SERIES_ENG_SA_TEST, 'test', TEST, THIRD_TEST, 'The Oval, London', 7, engSa),
      ],
    },
    {
      id: 's-nz-pak-test', name: SERIES_NZ_PAK_TEST, kind: 'test', format: TEST, teams: nzPak,
      matches: [
        match(now, 'fix-nz-pak-test', SERIES_NZ_PAK_TEST, 'test', TEST, FIRST_TEST, 'Basin Reserve, Wellington', 3, nzPak),
        match(now, 'nz-pak-test-2', SERIES_NZ_PAK_TEST, 'test', TEST, SECOND_TEST, 'Hagley Oval, Christchurch', 7, nzPak),
      ],
    },
  ];
}

/**
 * The next match of the headline series, in date order — one fixture per team pair and a spread of teams and
 * formats, so the hub never reads as one replayed rivalry. The whole schedules live in {@link seriesSchedules}.
 */
export function upcomingFixtures(now: Date = new Date()): Fixture[] {
  const schedules = seriesSchedules(now);
  const first = (id: string) => schedules.find((series) => series.id === id)?.matches[0];
  return ['s-ind-eng-t20', 's-eng-sa-test', 's-aus-sa-t20', 's-wi-sl-t20', 's-champions-trophy', 's-nz-pak-t20',
    's-t20-world-cup']
    .map(first)
    .filter((fixture): fixture is Fixture => fixture !== undefined)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** Finals from the days before the demo started, so the results card is never bare. */
export function seededHistory(): ResultLine[] {
  return [
    {
      id: 'hist-ind-aus',
      title: 'IND vs AUS',
      result: 'India Won by 6 Wickets',
      format: 'ODI',
      scores: [
        { code: 'IND', runs: 321, wickets: 4, overs: '46.3' },
        { code: 'AUS', runs: 320, wickets: 8, overs: '50.0' },
      ],
      venue: 'Narendra Modi Stadium, Ahmedabad',
      playedOn: '23 Dec 2026',
      performers: [
        { label: 'Top scorer', value: 'R Sharma 118* (94)' },
        { label: 'Best bowler', value: 'M Starc 3/52' },
      ],
      note: 'A chase built on Sharma’s masterclass, sealed with 21 balls to spare.',
    },
    {
      id: 'hist-nz-pak',
      title: 'NZ vs PAK',
      result: 'New Zealand Won by 14 Runs',
      format: 'ODI',
      scores: [
        { code: 'NZ', runs: 241, wickets: 7, overs: '50.0' },
        { code: 'PAK', runs: 227, wickets: 9, overs: '50.0' },
      ],
      venue: 'Eden Park, Auckland',
      playedOn: '22 Dec 2026',
      performers: [
        { label: 'Top scorer', value: 'K Williamson 87 (71)' },
        { label: 'Best bowler', value: 'T Boult 4/38' },
      ],
      note: 'Boult broke the middle order after Williamson set the platform.',
    },
    {
      id: 'hist-eng-sa',
      title: 'ENG vs SA',
      result: 'England Won by 5 Wickets',
      format: 'ODI',
      scores: [
        { code: 'ENG', runs: 312, wickets: 6, overs: '49.0' },
        { code: 'SA', runs: 311, wickets: 8, overs: '50.0' },
      ],
      venue: 'Lord’s, London',
      playedOn: '21 Dec 2026',
      performers: [
        { label: 'Top scorer', value: 'J Root 104 (119)' },
        { label: 'Best bowler', value: 'K Rabada 3/61' },
      ],
      note: 'Root anchored the tightest chase of the series with an over to spare.',
    },
    {
      id: 'hist-aus-sa',
      title: 'AUS vs SA',
      result: 'Australia Won by 24 Runs',
      format: 'T20I',
      scores: [
        { code: 'AUS', runs: 186, wickets: 6, overs: '20' },
        { code: 'SA', runs: 162, wickets: 8, overs: '20' },
      ],
      venue: 'Melbourne Cricket Ground',
      playedOn: '20 Dec 2026',
      performers: [
        { label: 'Top scorer', value: 'T Head 74 (49)' },
        { label: 'Best bowler', value: 'A Zampa 3/30' },
      ],
      note: 'Head took the powerplay apart and the chase never recovered.',
    },
    {
      id: 'hist-wi-sl',
      title: 'WI vs SL',
      result: 'West Indies Won by 5 Wickets',
      format: 'T20I',
      scores: [
        { code: 'WI', runs: 158, wickets: 5, overs: '19.1' },
        { code: 'SL', runs: 154, wickets: 7, overs: '20' },
      ],
      venue: 'Kensington Oval, Bridgetown',
      playedOn: '19 Dec 2026',
      performers: [
        { label: 'Top scorer', value: 'N Pooran 66* (38)' },
        { label: 'Best bowler', value: 'A Joseph 2/24' },
      ],
      note: 'Pooran finished it with five balls to spare under the Bridgetown floodlights.',
    },
  ];
}

export interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function countdownTo(target: Date, now: Date = new Date()): Countdown {
  const left = Math.max(0, target.getTime() - now.getTime());
  return {
    days: Math.floor(left / (24 * HOUR_MS)),
    hours: Math.floor((left % (24 * HOUR_MS)) / HOUR_MS),
    minutes: Math.floor((left % HOUR_MS) / MINUTE_MS),
    seconds: Math.floor((left % MINUTE_MS) / 1000),
  };
}

/** "25 Dec • 7:30 PM", the way the mockups write it. */
export function fixtureDate(date: Date): string {
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day} • ${time}`;
}

const TEAM_COLORS: Record<string, [string, string]> = {
  IND: ['#ff9933', '#138808'],
  AUS: ['#f5c518', '#1c7c3c'],
  ENG: ['#e43b3b', '#8f1d1d'],
  SA: ['#17a34a', '#0b5c2b'],
  NZ: ['#4b5563', '#111827'],
  PAK: ['#1d7a46', '#0d4a29'],
  SL: ['#1d4ed8', '#1e3a8a'],
  WI: ['#7f1d1d', '#450a0a'],
};

/** Two gradient stops for a team's badge. Unknown codes get a steady Krikbuzz blue. */
export function teamColors(code: string): [string, string] {
  return TEAM_COLORS[code.toUpperCase()] ?? ['#2f7df6', '#00429f'];
}
