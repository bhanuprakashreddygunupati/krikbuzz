import type { ReactNode } from 'react';

/** What a panel says when it has nothing to list yet, or could not load it. */
export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 px-4 pt-1 pb-5 text-soft">
      <p className="max-w-prose">{children}</p>
      {action}
    </div>
  );
}
