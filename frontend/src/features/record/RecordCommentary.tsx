import { useState } from 'react';
import type { FullRecord } from '../../services/matchRecords';

type Filter = 'all' | 1 | 2;

/** The whole story of the game, ball by ball, exactly as it was told on the day. */
export function RecordCommentary({ record }: { record: FullRecord }) {
  const [filter, setFilter] = useState<Filter>('all');
  const first = record.innings[0];
  const second = record.innings[1];
  const lines = record.commentary.filter((line) => filter === 'all' || line.innings === filter);

  return (
    <section aria-label="Full commentary" className="tile p-5">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[17px] font-extrabold font-stretch-semi-expanded">Every ball of it</h3>
        <div role="group" aria-label="Filter the commentary" className="flex flex-wrap gap-2">
          <button type="button" className="filter-pill" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            All
          </button>
          {first && (
            <button type="button" className="filter-pill" aria-pressed={filter === 1} onClick={() => setFilter(1)}>
              {first.battingTeam} innings
            </button>
          )}
          {second && (
            <button type="button" className="filter-pill" aria-pressed={filter === 2} onClick={() => setFilter(2)}>
              {second.battingTeam} innings
            </button>
          )}
        </div>
      </header>
      <ol className="grid gap-2" aria-label="Commentary lines">
        {lines.map((line, index) => (
          <li key={`${line.innings}-${line.over}.${line.ball}-${index}`} className="flex items-start gap-3 rounded-xl bg-board/45 px-3 py-2.5">
            <span className="over-chip shrink-0" aria-label={`Innings ${line.innings}, over ${line.over}, ball ${line.ball}`}>
              {line.over}.{line.ball}
            </span>
            <span className="min-w-0 flex-1 text-[14px] leading-snug">{line.text}</span>
          </li>
        ))}
      </ol>
      {lines.length === 0 && <p className="text-soft">No commentary was kept for this part of the game.</p>}
    </section>
  );
}
