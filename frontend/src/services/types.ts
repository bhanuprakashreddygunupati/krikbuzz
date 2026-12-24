// JSON shapes of the backend. See backend/src/main/java/com/krikbuzz/match/MatchViews.java and ball/BallEvent.java.

export type MatchStatus = 'LIVE' | 'INNINGS_BREAK' | 'COMPLETED';

export interface Player {
  id: string;
  name: string;
  fullName: string;
  role: 'BATTER' | 'KEEPER' | 'ALL_ROUNDER' | 'BOWLER';
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  players: Player[];
}

export interface BatterLine {
  playerId: string;
  name: string;
  position: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  dismissal: string;
  strikeRate: number;
}

export interface BowlerLine {
  playerId: string;
  name: string;
  maidens: number;
  runs: number;
  wickets: number;
  overs: string;
  economy: number;
}

export interface Extras {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  total: number;
}

export interface Partnership {
  wicket: number;
  batter1: string;
  batter1Runs: number;
  batter1Balls: number;
  batter2: string;
  batter2Runs: number;
  batter2Balls: number;
  runs: number;
  balls: number;
  unbroken: boolean;
}

export interface FallOfWicket {
  wicket: number;
  playerId: string;
  name: string;
  score: number;
  overs: string;
}

export interface OverSummary {
  /** Zero-based, like every `over` in the API. */
  over: number;
  bowler: string;
  bowlerId: string;
  /** Team runs in the over, extras included. */
  runs: number;
  /** Runs charged to the bowler — byes and leg byes are not theirs. */
  conceded: number;
  wickets: number;
  /** Total after this over. */
  score: number;
  wicketsDown: number;
  deliveries: string[];
  finished: boolean;
}

export interface Innings {
  number: number;
  battingTeamId: string;
  bowlingTeamId: string;
  target: number | null;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: Extras;
  batting: BatterLine[];
  bowling: BowlerLine[];
  partnerships: Partnership[];
  fallOfWickets: FallOfWicket[];
  overSummaries: OverSummary[];
  complete: boolean;
}

/** The whole live state after a ball. Every ball event carries it. */
export interface LiveScore {
  innings: number;
  status: MatchStatus;
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target: number | null;
  runsNeeded: number | null;
  ballsRemaining: number;
  requiredRunRate: number | null;
  striker: BatterLine | null;
  nonStriker: BatterLine | null;
  bowler: BowlerLine | null;
  partnership: Partnership | null;
  extras: Extras;
  currentOver: OverSummary | null;
  freeHit: boolean;
  summary: string;
}

export interface OverRef {
  innings: number;
  over: number;
}

export interface PastResult {
  cycle: number;
  result: string;
  scores: { teamId: string; shortName: string; runs: number; wickets: number; overs: string }[];
  /** When the last ball of that game was bowled. */
  endedAt?: string;
}

/** The toss of the current game. The backend has always sent it; older cached answers may lack it. */
export interface Toss {
  winnerId: string;
  decision: 'BAT' | 'BOWL';
  text: string;
}

/** An over that has not started yet, so predictions on it are open. */
export interface UpcomingOver {
  innings: number;
  /** Zero-based, like every `over` in the API. */
  over: number;
}

export interface Match {
  id: string;
  title: string;
  format: string;
  venue: string;
  oversPerInnings: number;
  status: MatchStatus;
  /** Which game this is. The demo match starts again after every result, under the same id. */
  cycle: number;
  teams: Team[];
  innings: Innings[];
  currentScore: LiveScore;
  result: string | null;
  lastSeq: number;
  /** The first ball of this game is the one after it. */
  cycleStartSeq: number;
  recentResults: PastResult[];
  toss?: Toss | null;
  upcomingOver?: UpcomingOver | null;
}

/** A decision review that came with this ball. */
export interface BallReview {
  teamId: string;
  won: boolean;
  originalOut: boolean;
}

export interface Ball {
  seq: number;
  matchId: string;
  cycle: number;
  innings: number;
  over: number;
  ball: number;
  runs: number;
  batRuns: number;
  isWicket: boolean;
  isLegal: boolean;
  /** Short form for a ball chip, such as "4", "W" or "nb+2". */
  label: string;
  text: string;
  wicket: { batter: BatterLine; fall: FallOfWicket; partnership: Partnership } | null;
  review: BallReview | null;
  score: LiveScore;
}

export type TextSource = 'AI' | 'FALLBACK';

export interface CommentaryLine {
  ballSeq: number;
  text: string;
  status: TextSource;
}

export interface InningsSummary {
  innings: number;
  text: string;
  /** The three points of the innings: total, top scorer, best bowler. */
  highlights: string[];
  status: TextSource;
}

export interface MatchSummary {
  id: string;
  title: string;
  format: string;
  venue: string;
  status: MatchStatus;
  /** Which game this is; the demo match starts again after every result, under the same id. */
  cycle?: number;
  teams: { id: string; name: string; shortName: string; runs: number | null; wickets: number | null; overs: string | null }[];
  summary: string;
}

export interface HeroCta {
  label: string;
  href: string;
}

export interface HeroContent {
  heading: string;
  sub: string;
  body: string;
  primaryCta: HeroCta;
  secondaryCta: HeroCta;
}

export interface HomeStat {
  label: string;
  value: string;
}

/** The whole landing page feed: hero copy, headline stats and the match cards. */
export interface HomeFeed {
  hero: HeroContent;
  stats: HomeStat[];
  matches: MatchSummary[];
}

export const BUCKETS = ['0-5', '6-10', '11+'] as const;
export type Bucket = (typeof BUCKETS)[number];

export interface Prediction extends OverRef {
  id: string;
  bucket: Bucket;
  /** VOID: the innings ended before the over was bowled. */
  status: 'PENDING' | 'SETTLED' | 'VOID';
  points: number;
  runs: number | null;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  correct: number;
  predictions: number;
}

export interface LeaderboardData {
  leaderboard: LeaderboardEntry[];
  /** The signed-in fan, who may rank below the listed entries. */
  me: LeaderboardEntry | null;
}

export interface ChatMessage {
  id: string;
  userId: string;
  name: string;
  text: string;
  timestamp: string;
}

export interface Answer {
  question: string;
  answer: string;
  source: 'AI' | 'SCORECARD';
  facts: string[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'FAN' | 'ADMIN';
  /** The two-letter country of the fan's mobile number: where we assume they are watching from. */
  country: string | null;
}

export interface Session {
  token: string;
  user: User;
}

/** Where the two verification messages went. */
export interface SentTo {
  email: string;
  mobile: string;
}

/** The verification codes and links. Only present while the server runs without a mail or SMS gateway. */
export interface VerificationDelivery {
  emailCode: string;
  mobileCode: string;
  emailLink: string;
  mobileLink: string;
}

/** What every auth call answers with: a signed-in session, or the verification still owed. */
export interface AuthOutcome {
  status: 'SIGNED_IN' | 'PENDING_VERIFICATION';
  token?: string | null;
  user: User;
  sentTo?: SentTo;
  delivery?: VerificationDelivery | null;
}

/** What an admin can ask the simulator to bowl. The server knows a few more. */
export type Outcome = 'RANDOM' | 'DOT' | 'FOUR' | 'SIX' | 'WICKET' | 'WIDE';

/** Messages on the `state` topic. */
export type StateNotice =
  | { type: 'play-resumed'; match: Match }
  | { type: 'over-settled'; cycle: number; innings: number; over: number; runs: number; points: Record<Bucket, number> }
  | { type: 'innings-summary'; cycle: number; summary: InningsSummary };
