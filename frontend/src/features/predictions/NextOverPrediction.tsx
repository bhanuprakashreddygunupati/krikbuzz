import { Panel } from '../../components/Panel';
import { useMatch } from '../../context/MatchContext';
import { overName } from '../../services/format';
import { battingTeam, openOvers } from '../../services/matchState';
import { BucketPicker } from './BucketPicker';

/** Asks for the runs in the over that comes next. */
export function NextOverPrediction({ className = '' }: { className?: string }) {
  const match = useMatch();
  const [next] = openOvers(match, 1);
  return (
    <Panel
      title="Predict the next over"
      className={className}
      aside={
        next && (
          <span className="text-soft">
            {overName(next.over)}, {battingTeam(match, next.innings).shortName}
          </span>
        )
      }
    >
      <div className="px-4 pt-1 pb-4">
        {next ? (
          <>
            <p className="mb-3">How many runs will it bring?</p>
            <BucketPicker key={`${match.cycle}-${next.innings}-${next.over}`} over={next} />
            <p className="mt-3 text-sm text-soft">
              10 points for the right range, 3 for the one next to it. Closes with the first ball of the over.
            </p>
          </>
        ) : (
          <p className="text-soft">Predictions open again when the next match starts.</p>
        )}
      </div>
    </Panel>
  );
}
