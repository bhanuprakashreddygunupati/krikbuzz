import { useState } from 'react';
import { Panel } from '../../components/Panel';
import { useMatch } from '../../context/MatchContext';
import { count, overName } from '../../services/format';
import { currentInnings, teamOf } from '../../services/matchState';

/** Smallest range of the scale, so that a quiet start does not look like a run feast. */
const MIN_SCALE = 14;

/** Runs in every over as bars, with a dot for each wicket. In a chase the first innings stands behind it. */
export function RunsPerOver({ className = '' }: { className?: string }) {
  const match = useMatch();
  const [picked, setPicked] = useState<number | null>(null);
  const innings = currentInnings(match);
  const first = match.innings.length > 1 ? match.innings[0]! : null;
  const team = teamOf(match, innings.battingTeamId);
  const all = [...innings.overSummaries, ...(first?.overSummaries ?? [])];
  const scale = Math.max(MIN_SCALE, ...all.map((over) => over.runs));

  const shown = innings.overSummaries.find((over) => over.over === picked) ?? innings.overSummaries.at(-1);
  const height = (runs: number) => `${(runs / scale) * 100}%`;

  return (
    <Panel
      secondary
      title="Runs per over"
      className={className}
      aside={
        shown && (
          <span className="text-sm text-soft tabular-nums">
            {overName(shown.over)}: {count(shown.runs, 'run')}
            {shown.wickets > 0 && `, ${count(shown.wickets, 'wicket')}`}
          </span>
        )
      }
    >
      <div className="px-4 pt-4 pb-3">
        <div
          role="img"
          aria-label={`${team.name}, runs per over: ${innings.overSummaries.map((over) => over.runs).join(', ') || 'none yet'}`}
          className="flex h-28 border-b border-control"
          onPointerLeave={() => setPicked(null)}
        >
          {Array.from({ length: match.oversPerInnings }, (_, over) => {
            const now = innings.overSummaries.find((candidate) => candidate.over === over);
            const then = first?.overSummaries.find((candidate) => candidate.over === over);
            return (
              <div
                key={over}
                onPointerEnter={() => setPicked(over)}
                className="relative flex-1 px-px"
              >
                {then && (
                  <span className="absolute inset-x-px bottom-0 bg-plate" style={{ height: height(then.runs) }} />
                )}
                {now && (
                  <span
                    className={`absolute bottom-0 transition-[height] duration-300 ${then ? 'inset-x-[28%]' : 'inset-x-px'} ${now.finished ? 'bg-ink' : 'bg-live'}`}
                    style={{ height: height(now.runs) }}
                  >
                    <span className="absolute inset-x-0 bottom-full flex flex-col items-center gap-0.5 pb-1">
                      {Array.from({ length: now.wickets }, (_, wicket) => (
                        <span key={wicket} className="size-1.5 rounded-full bg-event" />
                      ))}
                    </span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div aria-hidden className="mt-1 flex text-xs text-soft tabular-nums">
          {Array.from({ length: match.oversPerInnings }, (_, over) => (
            <span key={over} className="flex-1 text-center">
              {over === 0 || (over + 1) % 5 === 0 ? over + 1 : ''}
            </span>
          ))}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-soft">
          <Key className="bg-ink">{team.name}</Key>
          {first && <Key className="bg-plate">{teamOf(match, first.battingTeamId).name}</Key>}
          <Key className="rounded-full bg-event">Wicket</Key>
        </p>
      </div>
    </Panel>
  );
}

function Key({ className, children }: { className: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-2.5 ${className}`} />
      {children}
    </span>
  );
}
