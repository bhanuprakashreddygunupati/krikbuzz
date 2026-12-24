import { useEffect, useRef, useState } from 'react';
import { CloudSun, Lightbulb, Send, Swords } from 'lucide-react';
import {
  type FullRecord,
  type RecordAnswer,
  askRecord,
  loadAnalysis,
  pitchKnowledge,
} from '../../services/matchRecords';

const QUICK_QUESTIONS = [
  'Who is the man of the match?',
  'Who took the most wickets?',
  'Who had trouble on this pitch?',
  'What was the weather?',
  'How did it finish?',
];

interface Exchange {
  id: number;
  question: string;
  answer: RecordAnswer | null;
}

/**
 * The students-of-the-game corner: the conditions, every batter-bowler duel the game produced, what they add
 * up to — and a small assistant that answers from nothing but this record.
 */
export function RecordAnalysis({ record, matchId }: { record: FullRecord; matchId: string }) {
  const [analysis, setAnalysis] = useState(() => ({
    pitch: record.pitch,
    weather: record.weather,
    matchups: record.matchups,
    insights: [] as string[],
  }));

  useEffect(() => {
    let alive = true;
    void loadAnalysis(matchId, record).then((loaded) => {
      if (alive) {
        setAnalysis(loaded);
      }
    });
    return () => {
      alive = false;
    };
  }, [matchId, record]);

  const duels = [...analysis.matchups].sort((a, b) => b.dismissals - a.dismissals || a.runs - b.runs);

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="report-heading" className="tile p-5">
          <h3 id="report-heading" className="tile-head mb-3 flex items-center gap-2 text-[17px] font-extrabold">
            <span className="tile-icon grid size-8 place-items-center rounded-lg" aria-hidden>
              <CloudSun size={16} />
            </span>
            Pitch & weather report
          </h3>
          <dl className="grid gap-0">
            <div className="info-row">
              <dt>Pitch</dt>
              <dd className="max-w-72 text-right">{analysis.pitch}</dd>
            </div>
            <div className="info-row">
              <dt>Weather</dt>
              <dd className="max-w-72 text-right">{analysis.weather}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[13.5px] text-soft">{pitchKnowledge(analysis.pitch)}</p>
        </section>

        <section aria-labelledby="insights-heading" className="tile p-5">
          <h3 id="insights-heading" className="tile-head mb-3 flex items-center gap-2 text-[17px] font-extrabold">
            <span className="tile-icon tile-icon-sun grid size-8 place-items-center rounded-lg" aria-hidden>
              <Lightbulb size={16} />
            </span>
            What the record says
          </h3>
          <ul className="grid gap-2" aria-label="Record insights">
            {analysis.insights.map((insight) => (
              <li key={insight} className="flex items-start gap-2.5 rounded-xl bg-board/45 px-3 py-2.5 text-[13.5px] leading-snug">
                <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-live" />
                {insight}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="duels-heading" className="tile p-5">
        <h3 id="duels-heading" className="tile-head mb-1 flex items-center gap-2 text-[17px] font-extrabold">
          <span className="tile-icon tile-icon-green grid size-8 place-items-center rounded-lg" aria-hidden>
            <Swords size={16} />
          </span>
          Batter vs bowler, on this pitch
        </h3>
        <p className="mb-3 text-[13.5px] text-soft">
          Every duel the game produced — who got on top, and who kept losing the argument.
        </p>
        <div
          className="overflow-x-auto"
          tabIndex={0} // NOSONAR: scroll regions need a tab stop to be keyboard-scrollable; Safari never auto-focuses scrollers (WCAG 2.1.1, axe scrollable-region-focusable)
          role="region"
          aria-label="Batter versus bowler table"
        >
          <table className="record-table min-w-[36rem]" aria-label="Batter versus bowler matchups">
            <thead>
              <tr>
                <th scope="col">Batter</th>
                <th scope="col">Bowler</th>
                <th scope="col" className="num">Balls</th>
                <th scope="col" className="num">Runs</th>
                <th scope="col" className="num">4s</th>
                <th scope="col" className="num">6s</th>
                <th scope="col" className="num">Out</th>
                <th scope="col">Reading</th>
              </tr>
            </thead>
            <tbody>
              {duels.map((row) => (
                <tr key={`${row.batter}-${row.bowler}`}>
                  <td className="font-extrabold whitespace-nowrap">{row.batter}</td>
                  <td className="whitespace-nowrap">{row.bowler}</td>
                  <td className="num">{row.balls}</td>
                  <td className="num">{row.runs}</td>
                  <td className="num">{row.fours}</td>
                  <td className="num">{row.sixes}</td>
                  <td className={`num font-extrabold ${row.dismissals > 0 ? 'text-event' : ''}`}>{row.dismissals}</td>
                  <td>
                    {row.dismissals > 0 ? (
                      <span className="duel-flag duel-trouble">Batter in trouble</span>
                    ) : row.runs > row.balls ? (
                      <span className="duel-flag duel-bright">Batter on top</span>
                    ) : (
                      <span className="duel-flag duel-even">Even contest</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-soft">
          A study of form and conditions for fans of the game — on Krikbuzz the points are the only prizes.
        </p>
      </section>

      <AskTheRecord record={record} matchId={matchId} />
    </div>
  );
}

/** The record's own assistant: it answers only from what happened in this game. */
function AskTheRecord({ record, matchId }: { record: FullRecord; matchId: string }) {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const listEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [exchanges]);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || asking) {
      return;
    }
    setAsking(true);
    setQuestion('');
    const id = Date.now();
    setExchanges((current) => [...current, { id, question: trimmed, answer: null }]);
    const answer = await askRecord(matchId, record, trimmed);
    setExchanges((current) => current.map((each) => (each.id === id ? { ...each, answer } : each)));
    setAsking(false);
  }

  return (
    <section aria-labelledby="ask-record-heading" className="tile p-5">
      <h3 id="ask-record-heading" className="tile-head mb-1 text-[17px] font-extrabold">
        Ask this record
      </h3>
      <p className="mb-3 text-[13.5px] text-soft">
        Every answer comes from this game alone — the scorecard, the conditions, the commentary.
      </p>

      <div role="group" aria-label="Suggested questions about this record" className="mb-3 flex flex-wrap gap-2">
        {QUICK_QUESTIONS.map((quick) => (
          <button key={quick} type="button" className="suggest-chip" disabled={asking} onClick={() => void ask(quick)}>
            {quick}
          </button>
        ))}
      </div>

      <div role="region" aria-label="Record answers" aria-live="polite" className="grid gap-3">
        {exchanges.map((exchange) => (
          <div key={exchange.id} className="grid gap-2">
            <p className="chat-bubble-mine ml-auto w-fit max-w-[85%] px-3.5 py-2 text-[14px] break-words">{exchange.question}</p>
            {exchange.answer === null ? (
              <p className="text-[13.5px] text-soft">Reading the record…</p>
            ) : (
              <div className="chat-bubble grid max-w-[92%] gap-2">
                <p className="text-[14px] leading-snug">{exchange.answer.answer}</p>
                <ul className="grid gap-1" aria-label="Facts from the record">
                  {exchange.answer.facts.map((fact) => (
                    <li key={fact} className="text-[12px] font-medium text-soft">
                      • {fact}
                    </li>
                  ))}
                </ul>
                <p className="text-[11.5px] font-bold tracking-wide text-live uppercase">From the record</p>
              </div>
            )}
          </div>
        ))}
        <div ref={listEnd} />
      </div>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(question);
        }}
      >
        <label htmlFor="record-question" className="sr-only">
          Ask about this record
        </label>
        <input
          id="record-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Which bowler gave a batter trouble here?"
          className="min-w-0 flex-1 rounded-xl border border-line bg-board/60 px-3.5 py-2.5 text-[14px] font-medium placeholder:text-soft/70 focus:border-azure focus:outline-none"
        />
        <button type="submit" className="cta-azure h-11 px-4" disabled={asking || question.trim().length === 0} aria-label="Ask the record">
          <Send size={16} aria-hidden /> Ask
        </button>
      </form>
    </section>
  );
}
