import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const NEAR_PX = 60;

/**
 * Keeps a list scrolled to its newest item, unless the reader has scrolled up. `unseen` is true while something
 * new waits below. The first paint lands on the bottom at once; after that the list glides down, so new messages
 * and new answers are seen to arrive. The list is anchored to the floor of its pane (see .chat-anchor), so even a
 * chat with no messages or two sits at the bottom like every chat app, and scrolling always behaves the same way.
 */
export function useStickToBottom<T extends HTMLElement>(newest: unknown) {
  const ref = useRef<T>(null);
  const following = useRef(true);
  const painted = useRef(false);
  const [unseen, setUnseen] = useState(false);

  const toBottom = useCallback((smooth = true) => {
    const list = ref.current;
    if (list) {
      list.scrollTo({ top: list.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    }
    following.current = true;
    setUnseen(false);
  }, []);

  const onScroll = useCallback(() => {
    const list = ref.current!;
    following.current = list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_PX;
    if (following.current) {
      setUnseen(false);
    }
  }, []);

  useLayoutEffect(() => {
    if (following.current) {
      toBottom(painted.current);
    } else {
      setUnseen(true);
    }
    painted.current = true;
  }, [newest, toBottom]);

  return { ref, onScroll, unseen, toBottom };
}
