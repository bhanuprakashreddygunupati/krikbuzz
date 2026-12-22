import { describe, expect, it } from 'vitest';
import { LiveMatch, type MatchSource } from './liveMatch';
import { ball, commentary, CYCLE, innings, liveScore, match, settled } from './testMatch';
import type { Ball, CommentaryLine, Match } from './types';

/** The stored balls and commentary of one match, answering at once like a fast server. */
class FakeSource implements MatchSource {
  snapshot: Match | null;
  log: Ball[] = [];
  lines: CommentaryLine[] = [];
  failMatch = false;
  matchCalls = 0;
  ballCalls: number[] = [];
  commentaryCalls: number[] = [];

  constructor(snapshot: Match | null) {
    this.snapshot = snapshot;
  }

  async match(): Promise<Match> {
    this.matchCalls++;
    if (this.failMatch || !this.snapshot) {
      throw new Error('the server is down');
    }
    return this.snapshot;
  }

  async balls(since: number): Promise<{ balls: Ball[]; hasMore: boolean }> {
    this.ballCalls.push(since);
    return { balls: this.log.filter((each) => each.seq > since).slice(0, 1000), hasMore: false };
  }

  async commentary(since: number): Promise<CommentaryLine[]> {
    this.commentaryCalls.push(since);
    return this.lines.filter((each) => each.ballSeq > since);
  }
}

/** A match at ball 43, with the balls 41 to 43 stored. */
function ready() {
  const snapshot = match({ lastSeq: 43, cycleStartSeq: 40 });
  const source = new FakeSource(snapshot);
  source.log = [41, 42, 43].map((seq) =>
    ball(seq, liveScore({ runs: seq - 40, legalBalls: seq - 40, overs: `0.${seq - 40}` })),
  );
  return { source, snapshot, live: new LiveMatch(source) };
}

describe('catching up', () => {
  it('loads the match before the socket is up', async () => {
    const { source, live } = ready();
    live.start();
    await settled();

    expect(live.getState().match?.lastSeq).toBe(43);
    expect(live.getState().balls.map((each) => each.seq)).toEqual([41, 42, 43]);
    expect(source.matchCalls).toBe(1);
  });

  it('never repeats or reorders a ball when the socket races the replay', async () => {
    const { source, live } = ready();
    // Ball 45 arrives first over the socket, then 44, while the replay is still under way.
    source.log = [41, 42, 43, 44, 45].map((seq) => ball(seq, liveScore({ runs: seq - 40 })));
    live.start();
    live.onBall(ball(45, liveScore({ runs: 5 })));
    live.onBall(ball(44, liveScore({ runs: 4 })));
    live.onBall(ball(44, liveScore({ runs: 4 })));
    await settled();

    expect(live.getState().balls.map((each) => each.seq)).toEqual([41, 42, 43, 44, 45]);
    expect(live.getState().balls.at(-1)!.score.runs).toBe(5);
    expect(live.getState().connection).toBe('connecting');
  });

  it('fills a gap in the live feed from the stored balls', async () => {
    const { source, live } = ready();
    live.start();
    await settled();
    await live.onConnected();
    expect(live.getState().connection).toBe('live');

    // 44 and 45 were missed entirely; 46 arrives over the socket.
    source.log = [41, 42, 43, 44, 45, 46].map((seq) => ball(seq, liveScore({ runs: seq - 40 })));
    live.onBall(ball(46, liveScore({ runs: 6 })));
    await settled();

    expect(live.getState().balls.map((each) => each.seq)).toEqual([41, 42, 43, 44, 45, 46]);
    expect(source.ballCalls.at(-1)).toBe(43);
  });

  it('takes the score from the snapshot when it is newer than the feed', async () => {
    const { source, live } = ready();
    // The snapshot already knows ball 43; the replay only has 41 and 42.
    source.log = [41, 42].map((seq) => ball(seq, liveScore({ runs: seq - 40 })));
    live.start();
    await settled();

    const state = live.getState();
    expect(state.match!.lastSeq).toBe(43);
    expect(state.balls.map((each) => each.seq)).toEqual([41, 42]);
  });

  it('fetches the commentary for the balls before the interruption as well', async () => {
    const { source, live } = ready();
    source.lines = [commentary(43, 'Four!')];
    live.start();
    await settled();
    await live.onConnected();
    await settled();

    // The first fetch reaches back before the game, so nothing is missed; later ones cover the last ten balls.
    expect(source.commentaryCalls).toEqual([30, 33]);
    expect(live.getState().commentary.get(43)?.text).toBe('Four!');
    live.close();
  });
});

describe('losing and regaining the connection', () => {
  it('says how many balls it caught up on after a loss', async () => {
    const { source, live } = ready();
    live.start();
    await settled();
    await live.onConnected();

    live.onDisconnected(false);
    expect(live.getState().connection).toBe('reconnecting');

    source.log = [41, 42, 43, 44, 45, 46].map((seq) => ball(seq, liveScore({ runs: seq - 40 })));
    await live.onConnected();

    const state = live.getState();
    expect(state.connection).toBe('live');
    expect(state.recovered).toEqual({ missed: 3 });
    expect(state.balls.map((each) => each.seq)).toEqual([41, 42, 43, 44, 45, 46]);
  });

  it('says when the fan is offline', async () => {
    const { live } = ready();
    live.start();
    await settled();
    live.onDisconnected(true);
    expect(live.getState().connection).toBe('offline');
  });

  it('does not report a recovery on the first connect', async () => {
    const { live } = ready();
    live.start();
    await settled();
    await live.onConnected();
    expect(live.getState().recovered).toBeNull();
    expect(live.getState().connection).toBe('live');
    live.close();
  });
});

describe('new games and outages', () => {
  it('starts the feed again when play resumes with a new game', async () => {
    const { source, live } = ready();
    live.start();
    await settled();
    await live.onConnected();

    // The next game starts after ball 50. Balls 51 and 52 have already been bowled.
    const next = match({ cycle: CYCLE + 1, lastSeq: 52, cycleStartSeq: 50 });
    source.snapshot = next;
    source.log = [ball(51, liveScore({ runs: 1, innings: 1 }), { cycle: CYCLE + 1 }),
      ball(52, liveScore({ runs: 2, innings: 1 }), { cycle: CYCLE + 1 })];
    live.onPlayResumed(next);

    expect(live.getState().balls).toEqual([]);
    await settled();

    const state = live.getState();
    expect(state.match!.cycle).toBe(CYCLE + 1);
    expect(state.balls.map((each) => each.seq)).toEqual([51, 52]);
  });

  it('keeps an older game out of the feed', async () => {
    const { source, live } = ready();
    live.start();
    await settled();
    // An old notice of the game before this one must not clear the feed.
    live.onPlayResumed(match({ cycle: CYCLE - 1, lastSeq: 30, cycleStartSeq: 0 }));
    expect(live.getState().balls.map((each) => each.seq)).toEqual([41, 42, 43]);
    expect(source.matchCalls).toBe(1);
  });

  it('says so when the match cannot be reached at all', async () => {
    const source = new FakeSource(null);
    source.failMatch = true;
    const live = new LiveMatch(source);
    live.start();
    await settled();

    expect(live.getState().unreachable).toBe(true);
    expect(live.getState().match).toBeNull();
    live.close();
  });

  it('keeps the match it has when the server stops answering', async () => {
    const { source, live } = ready();
    live.start();
    await settled();
    await live.onConnected();

    source.failMatch = true;
    source.log = [];
    live.onBall(ball(45, liveScore({ runs: 5 }))); // 44 is missing, so this starts a catch-up that fails
    await settled();

    const state = live.getState();
    expect(state.unreachable).toBe(false);
    expect(state.match!.lastSeq).toBe(43);
    expect(state.balls.map((each) => each.seq)).toEqual([41, 42, 43]);
    live.close();
  });

  it('stops listening when it is closed', async () => {
    const { live } = ready();
    live.start();
    await settled();
    let heard = 0;
    live.subscribe(() => heard++);
    live.close();

    live.onBall(ball(44, liveScore({ runs: 4 })));
    live.onDisconnected(false);
    await settled();

    expect(heard).toBe(0);
    expect(live.getState().balls.map((each) => each.seq)).toEqual([41, 42, 43]);
  });
});
