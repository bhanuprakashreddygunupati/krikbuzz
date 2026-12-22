import { useState } from 'react';

/** The total on number plates, like a hand-operated scoreboard: three for the runs, up to two for the wickets. */
export function ScorePlates({ runs, wickets }: { runs: number; wickets: number }) {
  const digits = String(runs).padStart(3, ' ').split('');
  return (
    <span aria-hidden className="inline-flex items-center gap-[0.07em]">
      {digits.map((digit, index) => (
        <Plate key={index} digit={digit} />
      ))}
      <span className="mx-[0.06em] font-light text-soft">/</span>
      {String(wickets)
        .split('')
        .map((digit, index) => (
          <Plate key={index} digit={digit} alarm />
        ))}
    </span>
  );
}

/** @param alarm turns the plate orange for a moment when the digit changes, for wickets */
function Plate({ digit, alarm = false }: { digit: string; alarm?: boolean }) {
  const [shown, setShown] = useState({ digit, before: digit, turns: 0 });
  if (shown.digit !== digit) {
    setShown({ digit, before: shown.digit, turns: shown.turns + 1 });
  }
  if (digit === ' ') {
    return <span className="plate plate-blank" />;
  }
  if (shown.turns === 0) {
    return (
      <span className="plate">
        <span className="plate-half plate-top">{digit}</span>
        <span className="plate-half plate-bottom">{digit}</span>
      </span>
    );
  }
  const flash = alarm ? 'animate-flash' : '';
  return (
    <span key={shown.turns} className="plate">
      <span className={`plate-half plate-top ${flash}`}>{digit}</span>
      <span className="plate-half plate-bottom">{shown.before}</span>
      <span className="plate-half plate-top plate-drop">{shown.before}</span>
      <span className="plate-half plate-land">
        <span className={`plate-half plate-bottom ${flash}`}>{digit}</span>
      </span>
    </span>
  );
}
