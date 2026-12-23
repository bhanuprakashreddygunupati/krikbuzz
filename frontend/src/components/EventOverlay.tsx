import { useEffect, useRef, useState } from 'react';
import { useLive } from '../context/MatchContext';
import { ballMood, myTeam, type BigKind, type Mood } from '../services/fanMood';
import { sound } from '../services/sound';
import type { Ball } from '../services/types';
import { BOUNDARY_MS, BoundaryScene } from './BoundaryScene';
import { UmpireScene } from './UmpireScene';

export interface BigEvent {
  key: number;
  kind: BigKind;
  mood: Mood;
  team: string | null;
  teamName: string;
}

/** Words for the moments that stay words. Boundaries show a number and reviews get the umpire. */
const WORDS: Partial<Record<Exclude<BigKind, 'ball'>, [string, string]>> = {
  out: ['OUT!', 'gone'],
};

/** Every moment gets its three to four seconds on the stage, no more. */
const TIMES: Record<Exclude<BigKind, 'ball'>, number> = {
  six: BOUNDARY_MS,
  four: BOUNDARY_MS - 200,
  out: 3200,
  'review-won': 3400,
  'review-lost': 3400,
};

/** Moments that keep their confetti. */
const SPARKED = new Set<BigKind>(['six', 'out', 'review-won', 'review-lost']);

/**
 * The big-screen moment: a six, four, wicket or review lands and the whole page reacts, with its own sound. Twos,
 * threes and quieter cricket stay quiet — only the roars get the stage. A boundary is played out at the ground and
 * then its number lands; a review is signalled by the umpire and named below. How it feels depends on which side
 * this fan is cheering for — their team's joy is another country's groan.
 */
export function BigEventOverlay() {
  const balls = useLive((state) => state.balls);
  const connection = useLive((state) => state.connection);
  const match = useLive((state) => state.match);
  const seen = useRef(0);
  const [event, setEvent] = useState<BigEvent | null>(null);

  useEffect(() => {
    // Nothing that arrives during the opening catch-up is news; only live balls are.
    if (connection !== 'live') {
      seen.current = Math.max(seen.current, balls.at(-1)?.seq ?? 0);
      return;
    }
    const latest = balls.at(-1);
    if (!latest || latest.seq <= seen.current) {
      return;
    }
    seen.current = latest.seq;
    const { kind, mood, team } = ballMood(latest, myTeam(match));
    if (kind === 'ball') {
      return;
    }
    sound.play(kind, mood);
    const teamName = team ? (match?.teams.find((each) => each.id === team)?.name ?? '') : '';
    setEvent({ key: latest.seq, kind, mood, team, teamName });
  }, [balls, connection, match]);

  // Each moment leaves the stage on its own clock — later balls must not cut its curtain short or keep it hanging.
  useEffect(() => {
    if (!event || event.kind === 'ball') {
      return;
    }
    const timer = setTimeout(() => setEvent(null), TIMES[event.kind]);
    return () => clearTimeout(timer);
  }, [event]);

  if (!event) {
    return null;
  }
  return <EventCurtain event={event} />;
}

function EventCurtain({ event }: { event: BigEvent }) {
  const word = WORDS[event.kind as Exclude<BigKind, 'ball'>];
  return (
    <div
      key={event.key}
      aria-live="assertive"
      data-testid="event-curtain"
      className={`event-curtain event-${event.mood} ${event.kind === 'out' ? 'event-shake' : ''}`}
    >
      {SPARKED.has(event.kind) && (
        <div className="event-sparks" aria-hidden="true">
          {Array.from({ length: 16 }, (_, spark) => (
            <span
              key={spark}
              style={
                {
                  left: `${(spark * 97) % 100}%`,
                  animationDelay: `${((spark * 53) % 40) / 100}s`,
                  '--rot': `${(spark * 71) % 360}deg`,
                  '--fall': `${45 + ((spark * 37) % 55)}vh`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      {(event.kind === 'six' || event.kind === 'four') && (
        <BoundaryScene runs={event.kind === 'six' ? 6 : 4} teamName={event.teamName} />
      )}
      {(event.kind === 'review-won' || event.kind === 'review-lost') && (
        <UmpireScene won={event.kind === 'review-won'} teamName={event.teamName} />
      )}
      {word && (
        <>
          <p className="event-word">{word[0]}</p>
          <p className="event-line">
            {event.teamName && <span className="event-team">{event.teamName} · </span>}
            {word[1]}
          </p>
        </>
      )}
    </div>
  );
}

/** A quiet one-line reaction for a ball that is big but not curtain-big, used by the ticker. */
export function flashOf(ball: Ball): string | null {
  const { kind } = ballMood(ball, null);
  return kind === 'ball' ? null : kind;
}
