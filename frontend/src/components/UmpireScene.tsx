/**
 * The review, signalled from the middle: the umpire gives the classic sign and the decision stands below it. A lost
 * review keeps the finger raised — out stays out. A won review crosses the wrists above the head, the signal that the
 * decision is revoked.
 */
export function UmpireScene({ won, teamName }: { won: boolean; teamName: string }) {
  return (
    <div className="event-scene">
      <svg viewBox="0 0 220 220" className="umpire-scene" aria-hidden="true">
        {/* The coat and the hat. */}
        <path d="M76 96 Q110 82 144 96 L152 196 Q110 206 68 196 Z" fill="#f5f8ff" />
        <path d="M98 92 L110 112 L122 92" fill="none" stroke="#a7b7d6" strokeWidth={3} strokeLinecap="round" />
        <rect x={72} y={140} width={76} height={5} rx={2.5} fill="#a7b7d6" opacity={0.7} />
        <circle cx={110} cy={58} r={22} fill="#f2c9a0" />
        <circle cx={102} cy={56} r={2.4} fill="#0a1f45" />
        <circle cx={118} cy={56} r={2.4} fill="#0a1f45" />
        <path d="M102 68 Q110 74 118 68" fill="none" stroke="#0a1f45" strokeWidth={2.4} strokeLinecap="round" />
        <rect x={94} y={26} width={32} height={16} rx={5} fill="#f5f8ff" />
        <ellipse cx={110} cy={42} rx={40} ry={9} fill="#f5f8ff" />

        {/* The arms, drawn on from the shoulders. */}
        {won ? (
          /* The revoke signal: both arms raised, crossed at the wrists above the head. */
          <g>
            <path className="umpire-arm umpire-arm-left" d="M84 98 L58 60 L120 10" pathLength={100} fill="none" stroke="#f5f8ff" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
            <path className="umpire-arm umpire-arm-right" d="M136 98 L162 60 L100 10" pathLength={100} fill="none" stroke="#f5f8ff" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : (
          /* The classic out signal: one arm straight up, the finger raised. */
          <g>
            <line className="umpire-arm umpire-arm-left" x1={86} y1={100} x2={64} y2={176} pathLength={100} stroke="#f5f8ff" strokeWidth={13} strokeLinecap="round" />
            <line className="umpire-arm umpire-arm-right" x1={134} y1={100} x2={144} y2={44} pathLength={100} stroke="#f5f8ff" strokeWidth={13} strokeLinecap="round" />
            <line className="umpire-finger" x1={145} y1={40} x2={147} y2={22} pathLength={100} stroke="#f2c9a0" strokeWidth={7} strokeLinecap="round" />
          </g>
        )}
      </svg>
      <p className="review-word" data-testid="review-word">
        {won ? 'Review won' : 'Review lost'}
      </p>
      <p className="event-line">
        {teamName && <span className="event-team">{teamName} · </span>}
        {won ? 'the decision is overturned' : 'the decision stands'}
      </p>
    </div>
  );
}
