import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Panel } from '../../components/Panel';
import { useLive, useMatch } from '../../context/MatchContext';
import { CommentaryFeed } from './CommentaryFeed';

const LATEST = 12;

export function LiveCommentary({ className = '' }: { className?: string }) {
  const { id } = useMatch();
  const balls = useLive((state) => state.balls);
  return (
    <Panel
      title="Live commentary"
      className={className}
      aside={
        <Link to={`/matches/${id}/commentary`} className="inline-flex min-h-9 items-center gap-1 font-medium text-soft hover:text-ink">
          Every ball <ArrowRight size={16} aria-hidden />
        </Link>
      }
    >
      {balls.length === 0 ? (
        <p className="px-4 pb-4 text-soft">Commentary starts with the first ball.</p>
      ) : (
        <CommentaryFeed balls={balls.slice(-LATEST)} />
      )}
    </Panel>
  );
}
