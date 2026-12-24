import { ArrowRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { TeamBadge } from '../../components/Brand';
import { Modal } from '../../components/Modal';
import type { ResultLine } from '../../services/fixtures';

/** The full record of a match already played: the scores, the result, and the names of the day. */
export function RecordPopup({ record, matchId, onClose }: { record: ResultLine; matchId: string | undefined; onClose(): void }) {
  const [first, second] = record.scores;
  return (
    <Modal title="Match record" onClose={onClose}>
      <div className="grid gap-4">
        <p className="flex items-center justify-center gap-3">
          <TeamBadge code={first.code} large />
          <span className="text-[15px] font-extrabold">{record.title}</span>
          <TeamBadge code={second.code} large />
        </p>
        <p className="text-center text-[15px] font-extrabold text-live">{record.result}</p>

        <dl className="grid gap-0 rounded-xl bg-board/50 px-4 py-2">
          <div className="info-row">
            <dt>{first.code} innings</dt>
            <dd>
              {first.runs}/{first.wickets} <span className="font-medium text-soft">({first.overs} ov)</span>
            </dd>
          </div>
          <div className="info-row">
            <dt>{second.code} innings</dt>
            <dd>
              {second.runs}/{second.wickets} <span className="font-medium text-soft">({second.overs} ov)</span>
            </dd>
          </div>
          {record.venue && (
            <div className="info-row">
              <dt className="flex items-center gap-2">
                <MapPin size={15} aria-hidden className="text-sky" /> Played at
              </dt>
              <dd className="max-w-52">{record.venue}</dd>
            </div>
          )}
          <div className="info-row">
            <dt>Match</dt>
            <dd>
              {record.format}
              {record.playedOn ? ` • ${record.playedOn}` : ''}
            </dd>
          </div>
        </dl>

        {record.performers && record.performers.length > 0 && (
          <ul className="grid gap-2">
            {record.performers.map((performer) => (
              <li key={performer.label} className="flex items-center justify-between gap-3 rounded-xl bg-raised/50 px-4 py-2.5">
                <span className="text-[13px] font-bold text-soft">{performer.label}</span>
                <span className="text-[14px] font-extrabold">{performer.value}</span>
              </li>
            ))}
          </ul>
        )}

        {record.note && <p className="text-center text-[13.5px] text-soft">{record.note}</p>}

        <Link
          to={`/matches/records/${encodeURIComponent(record.id)}`}
          state={{ line: record, matchId }}
          className="cta-orange justify-center"
          onClick={onClose}
          aria-label={`Open the full record of ${record.title}`}
        >
          Open the full record <ArrowRight size={16} aria-hidden />
        </Link>

        {matchId && (
          <Link to={`/matches/${matchId}`} className="cta-azure justify-center" onClick={onClose}>
            Watch the next one live <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </div>
    </Modal>
  );
}
