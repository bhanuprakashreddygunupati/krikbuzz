import { Link } from 'react-router-dom';
import { teamColors } from '../services/fixtures';

/** The Krikbuzz wordmark with its green LIVE pill. The accessible name stays "Krikbuzz Live". */
export function Brand({ size = 'text-xl sm:text-2xl', link = true }: { size?: string; link?: boolean }) {
  const mark = (
    <>
      <span>Krikbuzz</span>
      <span className="brand-live">LIVE</span>
    </>
  );
  if (!link) {
    return <span className={`brand ${size}`}>{mark}</span>;
  }
  return (
    <Link to="/" aria-label="Krikbuzz Live — home" className={`brand ${size}`}>
      {mark}
    </Link>
  );
}

/** The hand-painted stroke that sits under the brush-script words. */
export function BrushStroke({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden className={`brush-stroke ${className}`}>
      <path d="M3 10 C 40 2, 90 2, 197 6 C 120 8, 60 12, 8 13 Z" fill="currentColor" opacity="0.9" />
    </svg>
  );
}

/** A team's three letters on a gradient plate of its own colours. */
export function TeamBadge({ code, large = false, title }: { code: string; large?: boolean; title?: string }) {
  const [from, to] = teamColors(code);
  return (
    <span
      aria-hidden={title ? undefined : true}
      title={title}
      className={`team-badge ${large ? 'team-badge-lg' : ''}`}
      style={{ background: `linear-gradient(150deg, ${from}, ${to})` }}
    >
      {code}
    </span>
  );
}

const FAN_COLORS: [string, string][] = [
  ['#f59e0b', '#b45309'],
  ['#3b82f6', '#1d4ed8'],
  ['#10b981', '#047857'],
  ['#a855f7', '#6d28d9'],
  ['#ef4444', '#b91c1c'],
  ['#06b6d4', '#0e7490'],
];

/** A fan's initial on a warm circle, in place of a photo. */
export function AvatarDot({ name, index = 0 }: { name: string; index?: number }) {
  const [from, to] = FAN_COLORS[index % FAN_COLORS.length] ?? FAN_COLORS[0]!;
  return (
    <span
      aria-hidden
      className="avatar-dot"
      style={{ background: `linear-gradient(150deg, ${from}, ${to})` }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
