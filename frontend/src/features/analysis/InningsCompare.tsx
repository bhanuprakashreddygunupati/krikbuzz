import { useState } from 'react';
import { Panel } from '../../components/Panel';
import { useMatch } from '../../context/MatchContext';
import { chartMax, lineGeometry, overStats } from '../../services/analysis';
import { currentInnings, teamOf } from '../../services/matchState';
import { InningsDetail } from './InningsDetail';
import { MatchPie } from './MatchPie';

const WIDTH = 640;
const HEIGHT = 210;
const PLOT = { left: 34, right: 8, top: 10, bottom: 26 };

const SKY = '#95c8fe';
const LIVE = '#1bf56f';

interface OverSeries {
  label: string;
  color: string;
  /** One value per over bowled. */
  values: number[];
  /** Wickets taken in each of those overs. */
  wickets: number[];
}

/**
 * The two innings of the match, over by over: how the runs flowed with the bat, and how each attack answered with the
 * ball. The 2nd innings is drawn against the 1st so the audience can see where the chase is racing or dragging — and
 * either graph opens the innings in detail when tapped.
 */
export function InningsCompare({ kind }: { kind: 'batting' | 'bowling' }) {
  const match = useMatch();
  const [detail, setDetail] = useState(false);
  const second = match.innings.length > 1 ? currentInnings(match) : null;
  const first = match.innings[0] ?? null;

  const series: OverSeries[] = [];
  for (const innings of [first, second]) {
    if (!innings) {
      continue;
    }
    const stats = overStats(innings);
    series.push({
      label: `${teamOf(match, innings.battingTeamId).name} ${innings.number === 1 ? '(1st innings)' : '(2nd innings)'}`,
      color: innings.number === 1 ? SKY : LIVE,
      values: stats.map((over) => (kind === 'batting' ? over.runs : over.conceded)),
      wickets: stats.map((over) => over.wickets),
    });
  }

  const flat = series.flatMap((entry) => entry.values);
  const max = chartMax(flat.length > 0 ? flat : [0]);
  const plotWidth = WIDTH - PLOT.left - PLOT.right;
  const plotHeight = HEIGHT - PLOT.top - PLOT.bottom;
  const overs = match.oversPerInnings;

  const described = series
    .map((entry) => `${entry.label}: ${entry.values.map((value, index) => `over ${index + 1}, ${value} ${kind === 'batting' ? 'runs' : 'conceded'}`).join('; ')}`)
    .join('. ');

  return (
    <Panel
      title={kind === 'batting' ? 'Batting, over by over' : 'Bowling, over by over'}
      aside={
        <span className="text-sm text-soft">
          {kind === 'batting' ? 'Runs scored' : 'Runs conceded · wickets'}
        </span>
      }
    >
      <button
        type="button"
        onClick={() => setDetail(true)}
        aria-label={`Open the innings in detail: ${kind === 'batting' ? 'batting' : 'bowling'}, every over of the 2nd innings against the 1st.`}
        className="block w-full rounded-board px-4 pt-2 pb-3 text-left hover:bg-raised/40 focus-visible:outline-2 focus-visible:outline-live"
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full"
          role="img"
          aria-label={`${kind === 'batting' ? 'Batting comparison' : 'Bowling comparison'}, every over of the 2nd innings against the 1st. ${described}`}
        >
          {/* The scale */}
          {[0, 0.5, 1].map((step) => {
            const y = PLOT.top + plotHeight * (1 - step);
            return (
              <g key={step}>
                <line x1={PLOT.left} y1={y} x2={WIDTH - PLOT.right} y2={y} stroke="#12244a" strokeWidth={1} />
                <text x={PLOT.left - 6} y={y + 4} textAnchor="end" fontSize={11} fill="#a7b7d6">
                  {Math.round(max * step)}
                </text>
              </g>
            );
          })}
          {/* Over numbers every five */}
          {Array.from({ length: overs }, (_, over) => over).map((over) => {
            const x = PLOT.left + ((over + 0.5) / overs) * plotWidth;
            return over === 0 || (over + 1) % 5 === 0 ? (
              <text key={over} x={x} y={HEIGHT - 8} textAnchor="middle" fontSize={11} fill="#a7b7d6">
                {over + 1}
              </text>
            ) : null;
          })}
          {/* The lines */}
          {series.map((entry) => {
            const geometry = lineGeometry(entry.values, max, plotWidth, plotHeight, overs);
            return (
              <g key={entry.label} transform={`translate(${PLOT.left} ${PLOT.top})`}>
                <polyline points={geometry.polyline} fill="none" stroke={entry.color} strokeWidth={2.5} strokeLinejoin="round" />
                {geometry.dots.map((dot, index) => (
                  <g key={index}>
                    <circle cx={dot.x} cy={dot.y} r={3.2} fill={entry.color} />
                    {kind === 'bowling' && entry.wickets[index]! > 0 && (
                      <circle cx={dot.x} cy={Math.max(6, dot.y - 12)} r={3} fill="#ff8a2a" />
                    )}
                  </g>
                ))}
              </g>
            );
          })}
        </svg>
        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-soft">
          {series.map((entry) => (
            <span key={entry.label} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: entry.color }} />
              {entry.label}
            </span>
          ))}
          {kind === 'bowling' && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-event" />
              Wicket
            </span>
          )}
        </span>
        {second === null && (
          <span className="mt-2 block text-sm text-soft">The 2nd innings joins this graph when the chase starts.</span>
        )}
        <span className="mt-2 block text-sm font-bold text-sky">
          See both innings in detail <span className="font-normal" aria-hidden>→</span>
        </span>
      </button>
      {detail && <InningsDetail onClose={() => setDetail(false)} />}
    </Panel>
  );
}

/** Where the match stands as a comparison: the pie and the two innings graphs. */
export function MatchAnalysis() {
  return (
    <section aria-label="Match analysis" className="mt-3">
      <h2 className="mb-2 text-lg font-bold font-stretch-semi-expanded">Match analysis</h2>
      <div className="grid gap-3 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <MatchPie />
        <div className="grid min-w-0 gap-3">
          <InningsCompare kind="batting" />
          <InningsCompare kind="bowling" />
        </div>
      </div>
    </section>
  );
}
