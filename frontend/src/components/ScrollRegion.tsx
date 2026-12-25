import type { ReactNode } from 'react';

/**
 * A scrolling block that keyboard users can reach. Without a focus stop and a name, a fan on a keyboard or a screen
 * reader cannot scroll a wide table at all. The focus stop is the one thing SonarCloud objects to, and it is needed
 * here: WCAG 2.1.1 and axe's scrollable-region-focusable rule require it on any scroller that has no focusable child.
 */
export function ScrollRegion({
  label,
  className,
  overflow = 'overflow-x-auto',
  children,
}: {
  label: string;
  className?: string;
  overflow?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0} // NOSONAR: scroll regions need a tab stop to be keyboard-scrollable; Safari never auto-focuses scrollers (WCAG 2.1.1, axe scrollable-region-focusable)
      className={`${overflow} ${className ?? ''}`.trim()}
    >
      {children}
    </div>
  );
}
