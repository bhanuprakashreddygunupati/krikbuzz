interface Props {
  /** The short form of a delivery: "0", "4", "W", "wd", "nb+2", "1lb" and so on. */
  label: string;
  /** Lets the chip pop in, for the ball that was just bowled. */
  fresh?: boolean;
}

export function BallChip({ label, fresh = false }: Props) {
  return (
    <span
      className={`inline-grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1.5 text-[13px] leading-none font-bold tabular-nums ${lookOf(label)} ${fresh ? 'animate-pop' : ''}`}
    >
      {label}
    </span>
  );
}

function lookOf(label: string): string {
  if (label.startsWith('W')) {
    return 'bg-event text-ground';
  }
  switch (label) {
    case '6':
      return 'bg-ink text-ground';
    case '4':
      return 'ring-2 ring-ink ring-inset';
    case '0':
      return 'text-soft ring-1 ring-control ring-inset';
    default:
      return /^\d$/.test(label) ? 'bg-plate' : 'border border-dashed border-soft text-soft';
  }
}
