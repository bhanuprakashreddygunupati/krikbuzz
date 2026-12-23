import { useEffect, useState } from 'react';

/** The whole boundary moment, bat swing to number: well inside the three to four seconds it gets. */
export const BOUNDARY_MS = 3600;

/** The number lands once the ball has reached the crowd. */
const NUMBER_DELAY = 1300;

/**
 * A boundary, played out: the bat swings, the ball flies into the stands (or races to the rope) and the crowd takes
 * it — then the number itself lands big instead of a word, counting up as it arrives.
 */
export function BoundaryScene({ runs, teamName }: { runs: 4 | 6; teamName: string }) {
  const intoCrowd = runs === 6;
  const counted = useCountUp(runs, NUMBER_DELAY);
  return (
    <div className="event-scene">
      <Stadium intoCrowd={intoCrowd} />
      <p
        className="boundary-number"
        data-testid="boundary-number"
        aria-label={intoCrowd ? 'Six!' : 'Four!'}
        style={{ animationDelay: `${NUMBER_DELAY}ms` }}
      >
        {counted ?? ''}
      </p>
      <p className="event-line">
        {teamName && <span className="event-team">{teamName} · </span>}
        {intoCrowd ? 'into the crowd' : 'races to the rope'}
      </p>
    </div>
  );
}

/** Counts 1, 2, … up to the runs as the number lands; with motion reduced the number simply arrives. */
function useCountUp(target: number, delayMs: number): number | null {
  const [value, setValue] = useState<number | null>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    const timers: number[] = [];
    timers.push(
      window.setTimeout(() => {
        let current = 0;
        const step = () => {
          current += 1;
          setValue(current);
          if (current < target) {
            timers.push(window.setTimeout(step, 95));
          }
        };
        step();
      }, delayMs),
    );
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [target, delayMs]);
  return value;
}

/** The ground: floodlights, a bowl of crowd, the batter and the ball. */
function Stadium({ intoCrowd }: { intoCrowd: boolean }) {
  return (
    <svg viewBox="0 0 420 208" className="stadium-scene" aria-hidden="true">
      <defs>
        <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f5f8ff" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#95c8fe" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#95c8fe" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* The bowl: two tiers of stands curving around the pitch. */}
      <path d="M14 168 Q210 96 406 168 L406 192 Q210 142 14 192 Z" fill="#0a2c5c" opacity="0.85" />
      <path d="M26 186 Q210 134 394 186 L394 200 Q210 162 26 200 Z" fill="#10306b" opacity="0.9" />

      {/* The crowd: rows of dots that flare up when the ball arrives. */}
      <g className="crowd-dots" data-testid="crowd-dots">
        {Array.from({ length: 26 }, (_, dot) => {
          const t = dot / 25;
          const x = 34 + t * 352;
          const upper = 168 - Math.sin(t * Math.PI) * 44;
          return <circle key={`u${dot}`} cx={x} cy={upper + 8} r={3.4} fill={dot % 3 === 0 ? '#1bf56f' : dot % 3 === 1 ? '#95c8fe' : '#a7b7d6'} opacity={0.85} />;
        })}
        {Array.from({ length: 22 }, (_, dot) => {
          const t = dot / 21;
          const x = 44 + t * 332;
          const lower = 190 - Math.sin(t * Math.PI) * 30;
          return <circle key={`l${dot}`} cx={x} cy={lower} r={3} fill={dot % 4 === 0 ? '#ff8a2a' : '#5470ab'} opacity={0.9} />;
        })}
      </g>

      {/* Floodlights at both ends. */}
      <g>
        <rect x={24} y={64} width={5} height={100} rx={2} fill="#5470ab" />
        <circle cx={26.5} cy={58} r={26} fill="url(#lampGlow)" />
        <rect x={378} y={64} width={5} height={100} rx={2} fill="#5470ab" />
        <circle cx={380.5} cy={58} r={26} fill="url(#lampGlow)" />
      </g>

      {/* The pitch and the rope. */}
      <ellipse cx={210} cy={190} rx={92} ry={13} fill="#1bf56f" opacity="0.22" />
      <ellipse cx={210} cy={190} rx={118} ry={19} fill="none" stroke="#f5f8ff" strokeWidth={1.6} strokeDasharray="5 6" opacity={0.5} />
      <line x1={168} y1={184} x2={196} y2={184} stroke="#f5f8ff" strokeWidth={1.6} opacity={0.75} />

      {/* The batter: a silhouette whose bat swings through the line of the ball. */}
      <g>
        <rect x={150} y={158} width={14} height={26} rx={6} fill="#0a1f45" />
        <circle cx={157} cy={150} r={9} fill="#0a1f45" />
        <path d="M148 143 a9 9 0 0 1 18 0 l0 3 l-18 0 Z" fill="#10306b" />
        <g className="bat-swing">
          <rect x={163} y={158} width={26} height={7} rx={3} fill="#ff8a2a" />
        </g>
      </g>

      {/* The ball: struck from the middle, into the stands or away to the rope. It rides its path from the origin. */}
      <g className={intoCrowd ? 'ball-flight ball-six' : 'ball-flight ball-four'}>
        <circle cx={0} cy={0} r={5} fill="#f5f8ff" />
      </g>
      {intoCrowd && <circle className="landing-ring" cx={302} cy={140} r={7} fill="none" stroke="currentColor" strokeWidth={2.5} />}
    </svg>
  );
}
