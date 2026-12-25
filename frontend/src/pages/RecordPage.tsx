import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarDays, MapPin, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { TeamBadge } from '../components/Brand';
import { Notice } from '../components/Notice';
import { TopBar } from '../pages/TopBar';
import { RecordAnalysis } from '../features/record/RecordAnalysis';
import { RecordCommentary } from '../features/record/RecordCommentary';
import { RecordSummaryTab } from '../features/record/RecordSummaryTab';
import { RecordScorecard } from '../features/record/RecordScorecard';
import type { ResultLine } from '../services/fixtures';
import { type FullRecord, loadFullRecord } from '../services/matchRecords';

const TABS = [
  { id: 'summary', name: 'Summary' },
  { id: 'scorecard', name: 'Scorecard' },
  { id: 'commentary', name: 'Commentary' },
  { id: 'analysis', name: 'Analysis' },
] as const;

type Tab = (typeof TABS)[number]['id'];

interface ArrivingState {
  line?: ResultLine;
  matchId?: string;
}

export function playedOnOf(endedAt: string | null): string | null {
  if (!endedAt) {
    return null;
  }
  const date = new Date(endedAt);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * One match already played, in full: the scorecards as tables anyone can read, the whole ball-by-ball story,
 * the names of the day, and the reading of the game — the conditions, and which batter struggled against
 * which bowler on this pitch.
 */
export function RecordPage() {
  const { recordId = '' } = useParams();
  const location = useLocation();
  const arriving = (location.state ?? {}) as ArrivingState;
  const matchId = arriving.matchId ?? 'demo';
  const [tab, setTab] = useState<Tab>('summary');

  const { data: record, isPending } = useQuery({
    queryKey: ['record', matchId, recordId],
    queryFn: () => loadFullRecord(matchId, recordId),
  });

  return (
    <div className="flex page-min flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-[88rem] flex-1 px-4 pt-6 pb-14 md:px-6">
        <h1 className="sr-only">Match record</h1>
        <Link to="/matches" className="view-all mb-4 w-fit" aria-label="Back to all matches">
          <ArrowLeft size={14} aria-hidden /> All matches
        </Link>

        {isPending && <Notice>Opening the record books…</Notice>}
        {!isPending && !record && (
          <Notice action={<Link to="/matches" className="cta-azure h-9 px-4 text-[14px]">Back to matches</Link>}>
            That match is not in the books yet. Every finished game appears here with its full record.
          </Notice>
        )}
        {record && (
          <>
            <RecordHeader record={record} />
            <nav aria-label="Record sections" className="strip no-scrollbar mt-5 overflow-x-auto">
              <ul className="flex gap-2">
                {TABS.map((each) => (
                  <li key={each.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setTab(each.id)}
                      aria-current={tab === each.id ? 'page' : undefined}
                      className="tab-link"
                    >
                      {each.name}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="mt-4" role="region" aria-label={`Match record: ${record.title}`}>
              {tab === 'summary' && <RecordSummaryTab record={record} />}
              {tab === 'scorecard' && <RecordScorecard record={record} />}
              {tab === 'commentary' && <RecordCommentary record={record} />}
              {tab === 'analysis' && <RecordAnalysis record={record} matchId={matchId} />}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

/** The headline of the record: who played, who won, where and when. */
function RecordHeader({ record }: { record: FullRecord }) {
  const playedOn = playedOnOf(record.endedAt);
  return (
    <header className="tile tile-live p-5 md:p-6">
      <div className="grid gap-3">
        <p className="flex flex-wrap items-center gap-3">
          <span className="tile-icon tile-icon-sun grid size-9 place-items-center rounded-lg" aria-hidden>
            <Trophy size={18} />
          </span>
          <span className="text-[13.5px] font-bold text-soft">Match record • {record.format}</span>
        </p>
        <p className="flex flex-wrap items-center gap-3 text-[19px] font-extrabold font-stretch-semi-expanded">
          <TeamBadge code={record.teams[0]?.shortName ?? 'IND'} large />
          {record.title}
          <TeamBadge code={record.teams[1]?.shortName ?? 'AUS'} large />
        </p>
        <p className="text-[17px] font-extrabold text-live" aria-label={`Result: ${record.result}`}>{record.result}</p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] font-medium text-soft">
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={14} aria-hidden className="text-sky" /> {record.venue}
          </span>
          {playedOn && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={14} aria-hidden className="text-sky" /> {playedOn}
            </span>
          )}
          {record.tossText && <span>{record.tossText}</span>}
        </p>
      </div>
    </header>
  );
}
