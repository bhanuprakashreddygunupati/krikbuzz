import { session } from './session';
import type { Ball, BallReview, Match } from './types';

/** How an event feels to this fan: celebration, commiseration, or just good cricket. */
export type Mood = 'good' | 'bad' | 'neutral';

const STORED_TEAM = 'krikbuzz.myTeam';

/**
 * Which team this fan is cheering for: the one they picked, then the team of their home country (from their account's
 * mobile number, or failing that their timezone), as long as that country has a side in this match.
 */
export function myTeam(match: Match | null): string | null {
  const picked = localStorage.getItem(STORED_TEAM);
  if (picked && match?.teams.some((team) => team.id === picked)) {
    return picked;
  }
  const home = session.get()?.user.country ?? guessCountry();
  const fromHome = teamOfCountry(home);
  return match?.teams.some((team) => team.id === fromHome) ? fromHome : null;
}

export function cheerFor(teamId: string | null): void {
  if (teamId) {
    localStorage.setItem(STORED_TEAM, teamId);
  } else {
    localStorage.removeItem(STORED_TEAM);
  }
}

/** The country the fan is watching from, best effort: timezone first, then the browser language. */
export function guessCountry(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
    const byZone = ZONES.find(([prefix]) => zone.startsWith(prefix));
    if (byZone) {
      return byZone[1];
    }
  } catch {
    /* timezone guessing is best effort */
  }
  const language = navigator.language ?? '';
  const region = language.split('-')[1];
  return region ? region.toUpperCase() : null;
}

export function countryOf(teamId: string): string | null {
  return TEAM_COUNTRIES[teamId] ?? null;
}

/** The team of a country, when this match has one. */
export function teamOfCountry(country: string | null): string | null {
  return country ? COUNTRY_TEAMS[country] ?? null : null;
}

/** The mood of a moment for a fan of {@code mine}: their team did well, or it went against them. */
export function moodFor(mine: string | null, theirs: string | null): Mood {
  if (!mine || !theirs) {
    return 'neutral';
  }
  return mine === theirs ? 'good' : 'bad';
}

export function ballMood(ball: Ball, mine: string | null): { kind: BigKind; mood: Mood; team: string | null } {
  if (ball.review) {
    return reviewMood(ball.review, mine);
  }
  if (ball.isWicket) {
    return { kind: 'out', mood: moodFor(mine, ball.score.bowlingTeamId), team: ball.score.bowlingTeamId };
  }
  if (ball.batRuns === 6) {
    return { kind: 'six', mood: moodFor(mine, ball.score.battingTeamId), team: ball.score.battingTeamId };
  }
  if (ball.batRuns === 4) {
    return { kind: 'four', mood: moodFor(mine, ball.score.battingTeamId), team: ball.score.battingTeamId };
  }
  return { kind: 'ball', mood: 'neutral', team: null };
}

export function reviewMood(review: BallReview, mine: string | null): { kind: BigKind; mood: Mood; team: string | null } {
  // A fan is happy when their side's review goes their way, and when the other side wastes one.
  const forUs = mine !== null && review.teamId === mine;
  const won = review.won;
  const mood: Mood = !mine ? 'neutral' : forUs === won ? 'good' : 'bad';
  return { kind: won ? 'review-won' : 'review-lost', mood, team: review.teamId };
}

export type BigKind = 'six' | 'four' | 'out' | 'review-won' | 'review-lost' | 'ball';

const COUNTRY_TEAMS: Record<string, string> = {
  IN: 'ind',
  AU: 'aus',
  GB: 'eng',
  ENGLAND: 'eng',
  PK: 'pak',
  NZ: 'nz',
  SA: 'sa',
  LK: 'sl',
  BD: 'ban',
  WI: 'wi',
  ZIM: 'zim',
  AF: 'afg',
};

const TEAM_COUNTRIES: Record<string, string> = Object.fromEntries(
  Object.entries(COUNTRY_TEAMS).map(([country, team]) => [team, country]),
);

const ZONES: [string, string][] = [
  ['Asia/Kolkata', 'IN'],
  ['Asia/Calcutta', 'IN'],
  ['Asia/Colombo', 'LK'],
  ['Asia/Dhaka', 'BD'],
  ['Asia/Karachi', 'PK'],
  ['Australia', 'AU'],
  ['Pacific/Auckland', 'NZ'],
  ['Europe/London', 'GB'],
  ['Africa/Johannesburg', 'SA'],
  ['America/Jamaica', 'WI'],
  ['Asia/Kabul', 'AF'],
  ['Africa/Harare', 'ZIM'],
];
