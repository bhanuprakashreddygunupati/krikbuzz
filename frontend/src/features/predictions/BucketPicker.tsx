import { Check } from 'lucide-react';
import { useMyPredictions, usePredict } from '../../hooks/queries';
import { overName, range } from '../../services/format';
import { BUCKETS, type OverRef } from '../../services/types';

/** The three ranges of runs for one over. Once a fan has picked, that is it: one prediction per over. */
export function BucketPicker({ over }: { over: OverRef }) {
  const { data: mine = [] } = useMyPredictions();
  const predict = usePredict();
  const saved = mine.find((prediction) => prediction.innings === over.innings && prediction.over === over.over);
  const chosen = saved?.bucket ?? (predict.isPending ? predict.variables.bucket : undefined);

  return (
    <div>
      <div role="group" aria-label={`Runs in ${overName(over.over).toLowerCase()}`} className="grid grid-cols-3 gap-2">
        {BUCKETS.map((bucket) => (
          <button
            key={bucket}
            type="button"
            aria-pressed={bucket === chosen}
            disabled={chosen !== undefined}
            onClick={() => predict.mutate({ over, bucket })}
            className="flex h-12 items-center justify-center gap-1.5 rounded-board border border-control text-lg font-bold tabular-nums transition-colors enabled:hover:border-live enabled:hover:text-live disabled:border-line disabled:text-soft aria-pressed:border-live aria-pressed:bg-live aria-pressed:text-ground"
          >
            {bucket === chosen && <Check size={18} strokeWidth={3} aria-hidden />}
            {range(bucket)}
          </button>
        ))}
      </div>
      {predict.error && (
        <p role="alert" className="mt-2 text-event">
          {predict.error.message}
        </p>
      )}
    </div>
  );
}
