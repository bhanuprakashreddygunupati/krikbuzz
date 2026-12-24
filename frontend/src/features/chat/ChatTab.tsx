import { ArrowDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AvatarDot } from '../../components/Brand';
import { Button } from '../../components/Button';
import { Composer } from '../../components/Composer';
import { Notice } from '../../components/Notice';
import { Panel } from '../../components/Panel';
import { useAuth } from '../../context/AuthContext';
import { useMatch } from '../../context/MatchContext';
import { useChat } from '../../hooks/queries';
import { useStickToBottom } from '../../hooks/useStickToBottom';
import { ApiError, api } from '../../services/api';
import { clock } from '../../services/format';
import { Leaderboard } from '../leaderboard/Leaderboard';
import { NextOverPrediction } from '../predictions/NextOverPrediction';

export function ChatTab() {
  return (
    <div className="columns-main">
      <Chat />
      <div className="column-side">
        <NextOverPrediction />
        <Leaderboard top={5} />
      </div>
    </div>
  );
}

function Chat() {
  const { id } = useMatch();
  const { user, requireSignIn } = useAuth();
  const { data: messages, isPending, error, refetch } = useChat();
  const list = useStickToBottom<HTMLOListElement>(messages?.at(-1)?.id);
  const [problem, setProblem] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  // The server says when the next message is allowed.
  const [resumeAt, setResumeAt] = useState(0);
  useEffect(() => {
    const wait = resumeAt - Date.now();
    if (wait <= 0) {
      return;
    }
    setPaused(true);
    const timer = setTimeout(() => {
      setPaused(false);
      setProblem(null);
    }, wait);
    return () => clearTimeout(timer);
  }, [resumeAt]);

  async function send(text: string): Promise<boolean> {
    setProblem(null);
    if (!(await requireSignIn('Create an account to join the chat.'))) {
      return false;
    }
    try {
      // The message comes back over the socket like everyone else's, so it is not added here.
      await api.postChat(id, text);
      list.toBottom();
      return true;
    } catch (failure) {
      const { message, retryAfterMs } = failure as ApiError;
      setProblem(message);
      if (retryAfterMs) {
        setResumeAt(Date.now() + retryAfterMs);
      }
      return false;
    }
  }

  return (
    <Panel title="Fans" className="panel-tall">
      <div className="relative min-h-0 flex-1">
        <ol
          ref={list.ref}
          onScroll={list.onScroll}
          tabIndex={0} // NOSONAR: scroll regions need a tab stop to be keyboard-scrollable; Safari never auto-focuses scrollers (WCAG 2.1.1, axe scrollable-region-focusable)
          aria-label="Messages"
          className="chat-anchor flex h-full flex-col overflow-y-auto overscroll-contain pb-2"
        >
          {isPending && <li><Notice>Loading the chat…</Notice></li>}
          {error && !messages && (
            <li>
              <Notice action={<Button look="quiet" onClick={() => void refetch()}>Try again</Button>}>{error.message}</Notice>
            </li>
          )}
          {messages?.length === 0 && <li><Notice>It is quiet in here. Say something about the last over.</Notice></li>}
          {messages?.map((message, index) => {
            // Your own words sit on the right in green; everyone else answers from the left. No more
            // hunting for what you typed.
            const mine = user !== null && message.userId === user.id;
            return (
              <li key={message.id} className={`flex items-end gap-2 px-4 py-1.5 ${mine ? 'justify-end' : ''}`}>
                {!mine && <AvatarDot name={message.name} index={index} />}
                <div className={`grid max-w-[78%] min-w-0 gap-0.5 ${mine ? 'justify-items-end' : ''}`}>
                  <p className={`flex items-baseline gap-2 text-[12.5px] ${mine ? 'flex-row-reverse' : ''}`}>
                    <span className={`font-bold ${mine ? 'text-live' : 'text-soft'}`}>{mine ? 'You' : message.name}</span>
                    <time dateTime={message.timestamp} className="text-soft tabular-nums">
                      {clock(message.timestamp)}
                    </time>
                  </p>
                  <p className={`chat-bubble ${mine ? 'chat-bubble-mine' : ''}`}>{message.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
        {list.unseen && (
          <button
            type="button"
            onClick={() => list.toBottom()}
            className="absolute bottom-3 left-1/2 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-board bg-ink px-3 font-bold text-ground"
          >
            New messages <ArrowDown size={16} aria-hidden />
          </button>
        )}
      </div>
      <Composer
        label="Your message"
        placeholder="Message other fans"
        action="Send message"
        maxLength={280}
        error={problem}
        disabled={paused}
        onSend={send}
      />
    </Panel>
  );
}
