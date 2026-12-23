import { useEffect, useRef, useState } from 'react';
import { useLive } from '../context/MatchContext';
import { ballMood, myTeam, type BigKind, type Mood } from '../services/fanMood';
import { sound } from '../services/sound';
import type { Ball } from '../services/types';

export interface BigEvent {
  key: number;
  kind: BigKind;
  mood: Mood;
  team: string | null;
  teamName: string;
}

const WORDS: Record<Exclude<BigKind, 'ball'>, [string, string]> = {
  six: ['SIX!', 'into the crowd'],
  four: ['FOUR!', 'races to the rope'],
  out: ['OUT!', 'gone'],
  'review-won': ['REVIEW WON', 'the decision is overturned'],
  'review-lost': ['REVIEW LOST', 'the decision stands'],
};

/**
 * The big-screen moment: a six, four, wicket or review lands and the whole page reacts, with its own sound. Twos,
 * threes and quieter cricket stay quiet — only the roars get the stage. How it feels depends on which side this fan
 * is cheering for — their team's joy is another country's groan.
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
    const timer = setTimeout(() => setEvent(null), kind === 'out' || kind.startsWith('review') ? 3200 : 2500);
    return () => clearTimeout(timer);
  }, [balls, connection, match]);

  if (!event) {
    return null;
  }
  return <EventCurtain event={event} />;
}

function EventCurtain({ event }: { event: BigEvent }) {
  const [word, line] = WORDS[event.kind as Exclude<BigKind, 'ball'>];
  return (
    <div
      key={event.key}
      aria-live="assertive"
      className={`event-curtain event-${event.mood} ${event.kind === 'out' ? 'event-shake' : ''}`}
    >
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
      <p className="event-word">{word}</p>
      <p className="event-line">
        {event.teamName && <span className="event-team">{event.teamName} · </span>}
        {line}
      </p>
    </div>
  );
}

/** A quiet one-line reaction for a ball that is big but not curtain-big, used by the ticker. */
export function flashOf(ball: Ball): string | null {
  const { kind } = ballMood(ball, null);
  return kind === 'ball' ? null : kind;
}
