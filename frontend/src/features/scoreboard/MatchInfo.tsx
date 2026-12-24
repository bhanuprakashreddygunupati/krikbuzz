import { MapPin } from 'lucide-react';
import { Panel } from '../../components/Panel';
import { useMatch } from '../../context/MatchContext';
import { rate } from '../../services/format';

/** The facts of the match, as on the mockup's Match Info card: venue, toss and the two run rates. */
export function MatchInfo({ className = '' }: { className?: string }) {
  const match = useMatch();
  const score = match.currentScore;
  return (
    <Panel
      title="Match info"
      className={className}
      aside={<MapPin size={17} aria-hidden className="text-sky" />}
    >
      <dl className="px-4 pb-4">
        <div className="info-row">
          <dt>Venue</dt>
          <dd className="max-w-56">{match.venue}</dd>
        </div>
        {match.toss && (
          <div className="info-row">
            <dt>Toss</dt>
            <dd className="max-w-56">{match.toss.text}</dd>
          </div>
        )}
        <div className="info-row">
          <dt>Current run rate</dt>
          <dd>{rate(score.runRate)}</dd>
        </div>
        {score.requiredRunRate !== null && (
          <div className="info-row">
            <dt>Required run rate</dt>
            <dd className="text-live">{rate(score.requiredRunRate)}</dd>
          </div>
        )}
        {score.target !== null && (
          <div className="info-row">
            <dt>Target</dt>
            <dd>{score.target}</dd>
          </div>
        )}
      </dl>
    </Panel>
  );
}
