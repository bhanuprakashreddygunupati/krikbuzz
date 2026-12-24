import { ArrowDown, Volume2 } from 'lucide-react';
import { type Dispatch, type SetStateAction, useState } from 'react';
import { Composer } from '../../components/Composer';
import { Panel } from '../../components/Panel';
import { speakAloud, speakAvailable, VoiceAsk } from '../../components/VoiceAsk';
import { useAuth } from '../../context/AuthContext';
import { useMatch } from '../../context/MatchContext';
import { useStickToBottom } from '../../hooks/useStickToBottom';
import { ApiError, api } from '../../services/api';
import type { Answer } from '../../services/types';
import aiRobot from '../../assets/ai-robot.png';
import { AtTheCrease } from '../scoreboard/AtTheCrease';
import { RunsPerOver } from '../scoreboard/RunsPerOver';

export interface Exchange {
  id: number;
  question: string;
  answer: Answer | null;
  error: string | null;
}

const SUGGESTIONS = [
  'What is the score?',
  'Who is the top scorer?',
  'Who has the best bowling figures?',
  'Which over was the most expensive?',
  'How did the last wicket fall?',
];

interface Props {
  /** Kept by the page, so the conversation is still there after a look at another tab. */
  conversation: Exchange[];
  onChange: Dispatch<SetStateAction<Exchange[]>>;
}

export function AskTab({ conversation, onChange }: Props) {
  const { id } = useMatch();
  const { requireSignIn } = useAuth();
  const last = conversation.at(-1);
  const list = useStickToBottom<HTMLDivElement>(`${last?.id}-${last?.answer !== null}-${last?.error}`);
  const [asking, setAsking] = useState(false);

  async function ask(question: string): Promise<boolean> {
    if (asking || !(await requireSignIn('Create an account to ask about the match.'))) {
      return false;
    }
    const exchange: Exchange = { id: Date.now(), question, answer: null, error: null };
    const finish = (result: Partial<Exchange>) =>
      onChange((current) => current.map((each) => (each.id === exchange.id ? { ...each, ...result } : each)));
    setAsking(true);
    onChange((current) => [...current, exchange]);
    try {
      finish({ answer: await api.ask(id, question) });
    } catch (failure) {
      finish({ error: (failure as ApiError).message });
    }
    setAsking(false);
    return true;
  }

  return (
    <div className="columns-main">
      <Panel title="Ask about this match" className="panel-tall">
        <div className="relative min-h-0 flex-1">
          <div
            ref={list.ref}
            onScroll={list.onScroll}
            tabIndex={0} // NOSONAR: scroll regions need a tab stop to be keyboard-scrollable; Safari never auto-focuses scrollers (WCAG 2.1.1, axe scrollable-region-focusable)
            aria-label="Conversation"
            className="chat-anchor flex h-full flex-col overflow-y-auto overscroll-contain px-4 pb-4"
          >
          {conversation.length === 0 && (
            <div className="flex items-start gap-4 pt-1">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-extrabold">
                  Ask the Match AI <span className="block text-[13px] font-bold text-soft">Your Cricket Assistant</span>
                </p>
                <p className="mt-2 max-w-prose text-soft">
                  Answers come from the live scorecard: scores, batting and bowling figures, wickets, partnerships and
                  what each over went for.
                </p>
              </div>
              <img src={aiRobot} alt="" aria-hidden className="art-screen -mt-1 w-24 shrink-0 max-sm:w-20" />
            </div>
          )}
          <div aria-live="polite" className="grid gap-5">
            {conversation.map((exchange) => (
              <div key={exchange.id}>
                <p className="ml-auto w-fit max-w-[85%] rounded-board bg-raised px-3 py-2 font-medium break-words">
                  {exchange.question}
                </p>
                <Reply exchange={exchange} />
              </div>
            ))}
          </div>
          </div>
          {list.unseen && (
            <button
              type="button"
              onClick={() => list.toBottom()}
              className="absolute bottom-3 left-1/2 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-board bg-ink px-3 font-bold text-ground"
            >
              New answers <ArrowDown size={16} aria-hidden />
            </button>
          )}
        </div>
        <div role="group" aria-label="Suggested questions" className="strip no-scrollbar flex gap-2 overflow-x-auto px-3 pb-3">
          {SUGGESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              disabled={asking}
              onClick={() => void ask(question)}
              className="suggest-chip shrink-0 disabled:text-soft"
            >
              {question}
            </button>
          ))}
        </div>
        <Composer
          label="Your question"
          placeholder="How many has Kohli scored?"
          action="Ask"
          maxLength={200}
          disabled={asking}
          aside={<VoiceAsk busy={asking} onTranscript={(question) => void ask(question)} />}
          onSend={ask}
        />
      </Panel>
      <div className="column-side">
        <AtTheCrease secondary />
        <RunsPerOver />
      </div>
    </div>
  );
}

function Reply({ exchange: { answer, error } }: { exchange: Exchange }) {
  if (error) {
    return <p className="mt-3 text-event">{error}</p>;
  }
  if (!answer) {
    return <p className="mt-3 text-soft">Checking the scorecard…</p>;
  }
  return (
    <div className="mt-3 max-w-prose">
      <p className="whitespace-pre-line">{answer.answer}</p>
      {speakAvailable() && (
        <button
          type="button"
          onClick={() => speakAloud(answer.answer)}
          aria-label="Read the answer aloud"
          title="Read the answer aloud"
          className="mt-2 inline-flex h-8 items-center gap-2 rounded-board border border-line px-3 text-[13px] font-bold text-soft transition-colors hover:border-control hover:text-ink"
        >
          <Volume2 size={16} aria-hidden />
          Listen
        </button>
      )}
      {answer.source === 'AI' && answer.facts.length > 0 && (
        <details className="mt-2 text-sm text-soft">
          <summary className="w-fit hover:text-ink">Written by AI from {answer.facts.length === 1 ? 'this fact' : 'these facts'}</summary>
          <ul className="mt-1 list-disc pl-5">
            {answer.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
