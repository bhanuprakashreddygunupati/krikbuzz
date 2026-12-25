import type { ReactNode } from 'react';

/**
 * A horizontally scrolling block that keyboard users can reach. Without a focus stop and a name, a fan on a
 * keyboard or a screen reader cannot scroll a wide table at all.
 */
export function ScrollRegion({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={`overflow-x-auto ${className ?? ''}`.trim()}>
      {children}
    </div>
  );
}
