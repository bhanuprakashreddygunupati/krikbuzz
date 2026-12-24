/**
 * The demo calendar of upcoming fixtures and a little history, for the home page's "Upcoming Matches" and
 * "Recent Results" cards. The fixtures roll forward from the moment the page loads, so the countdowns always
 * have something to count down to. Pure front-end dressing — the live match and its results come from the API.
 */

export interface FixtureTeam {
  code: string;
  name: string;
}

export interface Fixture {
  id: string;
  series: string;
  format: string;
  venue: string;
  startsAt: Date;
  teams: [FixtureTeam, FixtureTeam];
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

/** The fixtures still to come, anchored to half past seven in the evening a few days out, as in the mockups. */
export function upcomingFixtures(now: Date = new Date()): Fixture[] {
  const at = (days: number): Date => {
    const date = new Date(now.getTime() + days * 24 * HOUR_MS + 8 * HOUR_MS + 12 * MINUTE_MS);
    date.setMinutes(30, 0, 0);
    return date;
  };
  return [
    {
      id: 'fix-ind-eng',
      series: 'T20I Series',
      format: 'T20I',
      venue: 'Wankhede Stadium, Mumbai',
      startsAt: at(1),
      teams: [
        { code: 'IND', name: 'India' },
        { code: 'ENG', name: 'England' },
      ],
    },
    {
      id: 'fix-aus-sa',
      series: 'T20I Series',
      format: 'T20I',
      venue: 'Melbourne Cricket Ground',
      startsAt: at(3),
      teams: [
        { code: 'AUS', name: 'Australia' },
        { code: 'SA', name: 'South Africa' },
      ],
    },
    {
      id: 'fix-ind-aus',
      series: 'Champions Trophy',
      format: 'ODI',
      venue: 'Dubai International Stadium',
      startsAt: at(5),
      teams: [
        { code: 'IND', name: 'India' },
        { code: 'AUS', name: 'Australia' },
      ],
    },
    {
      id: 'fix-nz-pak',
      series: 'T20I Series',
      format: 'T20I',
      venue: 'Eden Park, Auckland',
      startsAt: at(8),
      teams: [
        { code: 'NZ', name: 'New Zealand' },
        { code: 'PAK', name: 'Pakistan' },
      ],
    },
  ];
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
        { code: 'IND', runs: 267, wickets: 4, overs: '42.3' },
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
      format: 'T20I',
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
        { code: 'ENG', runs: 312, wickets: 6, overs: '50.0' },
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
