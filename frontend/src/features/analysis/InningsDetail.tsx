import { Dialog } from '../../components/Dialog';
import { useMatch } from '../../context/MatchContext';
import { overStats } from '../../services/analysis';
import type { Innings } from '../../services/types';
import { teamOf } from '../../services/matchState';

/**
 * The full story of both innings: the numbers up top, then every over of the 2nd innings set beside the 1st — runs
 * and wickets — so the chase can be read ball by ball of the graph.
 */
export function InningsDetail({ onClose }: { onClose(): void }) {
  const match = useMatch();
  const first = match.innings[0] ?? null;
  const second = match.innings.length > 1 ? match.innings[1]! : null;

  return (
    <Dialog title="The innings in detail" wide onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <InningsCard innings={first} caption="1st innings" />
        <InningsCard innings={second} caption="2nd innings" />
      </div>
      <OverTable first={first} second={second} />
    </Dialog>
  );
}

function InningsCard({ innings, caption }: { innings: Innings | null; caption: string }) {
  const match = useMatch();
  if (!innings) {
    return (
      <section className="rounded-board bg-panel/60 p-4">
        <p className="text-sm text-soft">{caption}</p>
        <p className="mt-1 font-bold">Yet to bat</p>
      </section>
    );
  }
  const team = teamOf(match, innings.battingTeamId);
  const fours = innings.batting.reduce((sum, batter) => sum + batter.fours, 0);
  const sixes = innings.batting.reduce((sum, batter) => sum + batter.sixes, 0);
  return (
    <section className="rounded-board bg-panel/60 p-4">
      <p className="text-sm text-soft">
        {caption} · {team.name}
      </p>
      <p className="mt-1 text-2xl font-bold tabular-nums">
        {innings.runs}/{innings.wickets}
        <span className="ml-2 text-sm font-normal text-soft">
          {innings.overs} overs · run rate {innings.runRate.toFixed(2)}
        </span>
      </p>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-soft">Fours</dt>
          <dd className="font-bold tabular-nums">{fours}</dd>
        </div>
        <div>
          <dt className="text-soft">Sixes</dt>
          <dd className="font-bold tabular-nums">{sixes}</dd>
        </div>
        <div>
          <dt className="text-soft">Extras</dt>
          <dd className="font-bold tabular-nums">{innings.extras.total}</dd>
        </div>
      </dl>
    </section>
  );
}

function OverTable({ first, second }: { first: Innings | null; second: Innings | null }) {
  const match = useMatch();
  const firstStats = first ? overStats(first) : [];
  const secondStats = second ? overStats(second) : [];
  const overs = Math.max(firstStats.length, secondStats.length);
  const firstName = first ? teamOf(match, first.battingTeamId).shortName : '—';
  const secondName = second ? teamOf(match, second.battingTeamId).shortName : '—';

  return (
    <div className="mt-4">
      <table className="w-full text-sm">
        <caption className="pb-2 text-left text-sm text-soft">Every over, runs (wickets)</caption>
        <thead>
          <tr className="text-left text-soft">
            <th scope="col" className="w-14 py-1 font-normal">Over</th>
            <th scope="col" className="py-1 text-right font-normal">{firstName} · 1st</th>
            <th scope="col" className="py-1 text-right font-normal">{secondName} · 2nd</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {Array.from({ length: overs }, (_, index) => {
            const one = firstStats[index];
            const two = secondStats[index];
            const oneAhead = one && two ? one.runs >= two.runs : Boolean(one);
            return (
              <tr key={index} className="border-t border-line">
                <th scope="row" className="py-1 text-left font-normal text-soft">{index + 1}</th>
                <td className={`py-1 text-right ${one && oneAhead ? 'font-bold text-ink' : 'text-soft'}`}>
                  {one ? `${one.runs} (${one.wickets})` : '—'}
                </td>
                <td className={`py-1 text-right ${two && !oneAhead ? 'font-bold text-ink' : 'text-soft'}`}>
                  {two ? `${two.runs} (${two.wickets})` : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {second === null && <p className="mt-2 text-sm text-soft">The 2nd innings joins this table when the chase starts.</p>}
    </div>
  );
}
