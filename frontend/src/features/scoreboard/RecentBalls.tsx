import { BallChip } from '../../components/BallChip';
import { Panel } from '../../components/Panel';
import { useMatch } from '../../context/MatchContext';
import { count, overName } from '../../services/format';
import { currentInnings } from '../../services/matchState';

const OVERS = 3;

export function RecentBalls({ className = '' }: { className?: string }) {
  const overs = currentInnings(useMatch()).overSummaries.slice(-OVERS).reverse();
  return (
    <Panel title="Recent balls" className={className}>
      {overs.length === 0 && <p className="px-4 pb-4 text-soft">No ball has been bowled in this innings yet.</p>}
      <ol>
        {overs.map((over, row) => (
          <li key={over.over} className="flex min-h-11 items-center gap-3 border-t border-line px-4 py-1.5">
            <span className="w-24 shrink-0 leading-tight sm:w-36">
              {overName(over.over)} <span className="block text-soft sm:inline">{over.bowler}</span>
            </span>
            <span className="flex flex-wrap gap-1">
              {over.deliveries.map((label, index) => (
                <BallChip key={index} label={label} fresh={row === 0 && index === over.deliveries.length - 1} />
              ))}
            </span>
            <span className="ml-auto shrink-0 font-bold tabular-nums">{count(over.runs, 'run')}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
