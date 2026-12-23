import { MessageCircleQuestionMark, MessagesSquare, RectangleEllipsis, Target } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useMatch } from '../context/MatchContext';

export const TABS = [
  { path: 'overview', name: 'Overview' },
  { path: 'scorecard', name: 'Scorecard' },
  { path: 'commentary', name: 'Commentary' },
  { path: 'predict', name: 'Predict' },
  { path: 'fans', name: 'Fans' },
  { path: 'ask', name: 'Ask AI' },
];

const addressOf = (matchId: string, path: string) =>
  path === 'overview' ? `/matches/${matchId}` : `/matches/${matchId}/${path}`;

/** All six tabs. They scroll sideways when they do not fit. */
export function MatchTabs({ active }: { active: string }) {
  const { id } = useMatch();
  const current = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    current.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active]);
  return (
    <nav aria-label="Match" className="strip no-scrollbar mx-auto max-w-[88rem] overflow-x-auto px-2 md:px-4">
      <ul className="flex">
        {TABS.map(({ path, name }) => (
          <li key={path} className="shrink-0">
            <Link
              ref={path === active ? current : undefined}
              to={addressOf(id, path)}
              aria-current={path === active ? 'page' : undefined}
              className="relative grid h-11 place-items-center px-3 font-medium text-soft -outline-offset-2 transition-colors hover:text-ink aria-[current]:font-bold aria-[current]:text-ink aria-[current]:after:absolute aria-[current]:after:inset-x-3 aria-[current]:after:bottom-0 aria-[current]:after:h-[3px] aria-[current]:after:bg-live"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const SHORTCUTS = [
  { path: 'overview', name: 'Match', icon: RectangleEllipsis, covers: ['overview', 'scorecard', 'commentary'] },
  { path: 'predict', name: 'Predict', icon: Target, covers: ['predict'] },
  { path: 'fans', name: 'Fans', icon: MessagesSquare, covers: ['fans'] },
  { path: 'ask', name: 'Ask AI', icon: MessageCircleQuestionMark, covers: ['ask'] },
];

/** Phones only: keeps what fans do during the match within reach of the thumb. */
export function BottomNav({ active }: { active: string }) {
  const { id } = useMatch();
  return (
    <nav aria-label="Quick access" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-board pb-[env(safe-area-inset-bottom)] sm:hidden">
      <ul className="grid grid-cols-4">
        {SHORTCUTS.map(({ path, name, icon: Icon, covers }) => (
          <li key={path}>
            <Link
              to={addressOf(id, path)}
              aria-current={covers.includes(active) ? 'page' : undefined}
              className="flex h-14 flex-col items-center justify-center gap-0.5 text-[13px] font-medium text-soft -outline-offset-2 aria-[current]:font-bold aria-[current]:text-live"
            >
              <Icon size={22} aria-hidden />
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
