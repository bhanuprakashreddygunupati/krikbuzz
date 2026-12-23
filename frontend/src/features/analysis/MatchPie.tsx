import { useNavigate } from 'react-router-dom';
import { Panel } from '../../components/Panel';
import { useMatch } from '../../context/MatchContext';
import { runSources } from '../../services/analysis';
import type { SourceSlice } from '../../services/analysis';

const COLORS: Record<SourceSlice['key'], string> = {
  fours: '#95c8fe',
  sixes: '#1bf56f',
  running: '#5470ab',
  extras: '#ff8a2a',
};

/** The match in one circle: where every run came from. Clicking it opens the detailed score. */
export function MatchPie({ className = '' }: { className?: string }) {
  const match = useMatch();
  const navigate = useNavigate();
  const slices = runSources(match.innings);
  const total = slices.reduce((sum, slice) => sum + slice.runs, 0);

  // The ring: each slice is an arc of one circle, laid end to end.
  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  let travelled = 0;
  const arcs = slices.map((slice) => {
    const share = total > 0 ? slice.runs / total : 0;
    const arc = { ...slice, share, dash: share * circumference, offset: -travelled };
    travelled += arc.dash;
    return arc;
  });

  const described = `${slices.map((slice) => `${slice.label} ${slice.runs}`).join(', ')}. ${total} runs in all.`;

  return (
    <Panel title="Where the runs came from" className={className}>
      <button
        type="button"
        onClick={() => navigate(`/matches/${match.id}/scorecard`)}
        className="block w-full rounded-board px-4 pt-2 pb-4 text-left hover:bg-raised/40 focus-visible:outline-2 focus-visible:outline-live"
        aria-label={`Where the runs came from. ${described} Open the full scorecard.`}
      >
        <div className="mx-auto flex max-w-sm items-center gap-5">
          <svg viewBox="0 0 160 160" className="w-32 shrink-0 sm:w-36" role="presentation">
            <g transform="rotate(-90 80 80)">
              {total === 0 ? (
                <circle cx={80} cy={80} r={radius} fill="none" stroke="#10306b" strokeWidth={26} />
              ) : (
                arcs.map((arc) => (
                  <circle
                    key={arc.key}
                    cx={80}
                    cy={80}
                    r={radius}
                    fill="none"
                    stroke={COLORS[arc.key]}
                    strokeWidth={26}
                    strokeDasharray={`${arc.dash} ${circumference - arc.dash}`}
                    strokeDashoffset={arc.offset}
                  />
                ))
              )}
            </g>
          </svg>
          <div className="min-w-0 flex-1">
            <p className="text-2xl font-bold tabular-nums">{total || '—'}</p>
            <p className="text-sm text-soft">{total === 0 ? 'No runs yet' : 'runs in the match'}</p>
            <div className="mt-2 space-y-1 text-[13px]">
              {arcs.map((arc) => (
                <div key={arc.key} className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: COLORS[arc.key] }} />
                  <span className="mr-auto truncate text-soft">{arc.label}</span>
                  <span className="tabular-nums">{arc.runs}</span>
                  <span className="w-9 text-right text-soft tabular-nums">{Math.round(arc.share * 100)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <span className="mt-3 block text-sm font-bold text-sky">
          See the full scorecard <span className="font-normal" aria-hidden>→</span>
        </span>
      </button>
    </Panel>
  );
}
