import { applyBall } from './matchState';
import type { Ball, CommentaryLine, Match } from './types';

export type Connection = 'connecting' | 'live' | 'catching-up' | 'reconnecting' | 'offline';

export interface LiveState {
  connection: Connection;
  match: Match | null;
  /** Every ball of the current game, oldest first, without gaps. */
  balls: Ball[];
  /** By `seq` of the ball. A line arrives after its ball, because nothing waits for the AI. */
  commentary: ReadonlyMap<number, CommentaryLine>;
  /** Set after a lost connection was restored: how many balls the fan had missed. */
  recovered: { missed: number } | null;
  /** True when the match has never loaded and the last attempt failed. */
  unreachable: boolean;
}

export interface MatchSource {
  match(): Promise<Match>;
  /** The balls after `since`, in order. `hasMore` is true when the answer stops before the latest ball. */
  balls(since: number): Promise<{ balls: Ball[]; hasMore: boolean }>;
  commentary(since: number): Promise<CommentaryLine[]>;
}

const RETRY_DELAYS_MS = [500, 1000, 2000, 4000, 8000];
/** The server handles a new subscription shortly after it arrives, so a ball can slip through right then. */
const RECHECK_MS = 2000;
const MAX_ROUNDS = 10;
/** Commentary for the last balls before a lost connection may not have arrived either. */
const COMMENTARY_OVERLAP = 10;

/**
 * Keeps one match up to date and never loses, repeats or reorders a ball, whatever the connection does.
 *
 * After every (re)connect:
 *  1. the socket is already subscribed, so new balls arrive and are held back;
 *  2. the stored balls after the last one we have are requested;
 *  3. both are merged by `seq`, which also drops duplicates;
 *  4. they are applied strictly in order, and from then on live balls go straight through.
 *
 * A gap in the live feed starts the same procedure, so there is only one way to recover.
 */
export class LiveMatch {
  private state: LiveState = {
    connection: 'connecting',
    match: null,
    balls: [],
    commentary: new Map(),
    recovered: null,
    unreachable: false,
  };
  private readonly listeners = new Set<() => void>();
  /** Balls that have arrived but do not follow the last one yet. */
  private readonly held = new Map<number, Ball>();
  /** The last ball in `state.balls`. */
  private lastSeq = 0;
  private catchingUp: Promise<void> | null = null;
  private connected = false;
  private lostAt: number | null = null;
  private failures = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;

  constructor(private readonly source: MatchSource) {}

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getState = () => this.state;

  /** Loads the match, so the page has something to show before the socket is up. */
  start() {
    this.closed = false;
    void this.catchUp();
  }

  close() {
    this.closed = true;
    this.connected = false;
    clearTimeout(this.timer);
  }

  /** The socket is open and subscribed to the topics of the match. */
  async onConnected(): Promise<void> {
    this.connected = true;
    this.update({ connection: this.state.match ? 'catching-up' : 'connecting' });
    // A request that is under way may have been answered before the subscription, so it does not count.
    await this.catchingUp;
    await this.catchUp();
    if (this.connected) {
      this.schedule(() => void this.catchUp(), RECHECK_MS);
    }
  }

  onDisconnected(offline: boolean) {
    if (this.connected) {
      this.lostAt = this.lastSeq;
    }
    this.connected = false;
    this.update({
      connection: offline ? 'offline' : this.state.match ? 'reconnecting' : 'connecting',
      recovered: null,
    });
  }

  onBall(ball: Ball) {
    if (ball.seq <= this.lastSeq) {
      return;
    }
    this.held.set(ball.seq, ball);
    if (!this.catchingUp && this.applyHeld() !== 'in-order') {
      void this.catchUp();
    }
  }

  onCommentary(line: CommentaryLine) {
    this.addCommentary([line]);
  }

  /** Play has resumed after a break. The notice brings the new innings or the new game along. */
  onPlayResumed(match: Match) {
    if (this.state.match && match.lastSeq >= this.state.match.lastSeq) {
      this.replaceMatch(match);
      if (this.lastSeq < match.lastSeq) {
        void this.catchUp();
      }
    }
  }

  private catchUp(): Promise<void> {
    this.catchingUp ??= this.fetchMissed()
      .then(
        () => {
          this.failures = 0;
          this.reportLive();
        },
        () => {
          this.update({ unreachable: this.state.match === null });
          const delay = RETRY_DELAYS_MS[Math.min(this.failures++, RETRY_DELAYS_MS.length - 1)]!;
          this.schedule(() => void this.catchUp(), delay);
        },
      )
      .finally(() => {
        this.catchingUp = null;
        // Balls that arrived in the last moments were only held.
        if (this.failures === 0 && this.applyHeld() !== 'in-order') {
          this.schedule(() => void this.catchUp(), RETRY_DELAYS_MS[0]!);
        }
      });
    return this.catchingUp;
  }

  private async fetchMissed(): Promise<void> {
    if (!this.state.match) {
      this.replaceMatch(await this.source.match());
    }
    const commentaryFrom = Math.max(0, this.lastSeq - COMMENTARY_OVERLAP);
    await this.replay();
    // Not awaited: the score never waits for commentary.
    void this.source.commentary(commentaryFrom).then(
      (lines) => this.addCommentary(lines),
      () => undefined,
    );
  }

  private async replay(): Promise<void> {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const { balls, hasMore } = await this.source.balls(this.lastSeq);
      balls.forEach((ball) => this.held.set(ball.seq, ball));
      // The stored balls have no holes, so if they start later, the ones before are no longer kept.
      this.lastSeq = Math.max(this.lastSeq, balls[0] ? balls[0].seq - 1 : this.state.match!.lastSeq);
      if (this.applyHeld() === 'new-snapshot-needed') {
        this.replaceMatch(await this.source.match());
      } else if (!hasMore && this.lastSeq >= this.state.match!.lastSeq) {
        return;
      }
    }
    throw new Error('The replay did not reach the latest ball');
  }

  /** Moves held balls to the feed for as long as each one follows the last. */
  private applyHeld(): 'in-order' | 'gap' | 'new-snapshot-needed' {
    let { match } = this.state;
    if (!match) {
      return 'in-order';
    }
    const added: Ball[] = [];
    let outcome: ReturnType<LiveMatch['applyHeld']> = 'in-order';
    for (const seq of this.held.keys()) {
      if (seq <= this.lastSeq) {
        this.held.delete(seq);
      }
    }
    while (this.held.size > 0) {
      const next = this.held.get(this.lastSeq + 1);
      if (!next) {
        outcome = 'gap';
        break;
      }
      // A snapshot can be newer than the feed. Such balls belong in the feed, but the score already has them.
      const after: Match | null = next.seq <= match.lastSeq ? match : applyBall(match, next);
      if (!after) {
        outcome = 'new-snapshot-needed';
        break;
      }
      match = after;
      added.push(next);
      this.held.delete(next.seq);
      this.lastSeq = next.seq;
    }
    if (added.length > 0) {
      this.update({ match, balls: [...this.state.balls, ...added] });
    }
    return outcome;
  }

  private replaceMatch(match: Match) {
    const known = this.state.match;
    if (known && known.lastSeq > match.lastSeq) {
      return;
    }
    const sameGame = known?.cycle === match.cycle;
    if (!sameGame) {
      this.lastSeq = match.cycleStartSeq;
    }
    this.update({
      match,
      unreachable: false,
      ...(sameGame ? {} : { balls: [], commentary: new Map() }),
    });
  }

  private addCommentary(lines: CommentaryLine[]) {
    if (lines.length === 0) {
      return;
    }
    const from = this.state.match?.cycleStartSeq ?? 0;
    const commentary = new Map(this.state.commentary);
    for (const line of lines) {
      if (line.ballSeq > from) {
        commentary.set(line.ballSeq, line);
      }
    }
    this.update({ commentary });
  }

  private reportLive() {
    if (!this.connected) {
      return;
    }
    const recovered = this.lostAt === null ? this.state.recovered : { missed: this.lastSeq - this.lostAt };
    this.lostAt = null;
    this.update({ connection: 'live', recovered });
  }

  private schedule(task: () => void, delay: number) {
    clearTimeout(this.timer);
    if (!this.closed) {
      this.timer = setTimeout(task, delay);
    }
  }

  private update(change: Partial<LiveState>) {
    if (!this.closed) {
      this.state = { ...this.state, ...change };
      this.listeners.forEach((listener) => listener());
    }
  }
}
