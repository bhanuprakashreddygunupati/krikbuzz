import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const NEAR_PX = 60;

/**
 * Keeps a list scrolled to its newest item, unless the reader has scrolled up. `unseen` is true while something
 * new waits below.
 */
export function useStickToBottom<T extends HTMLElement>(newest: unknown) {
  const ref = useRef<T>(null);
  const following = useRef(true);
  const [unseen, setUnseen] = useState(false);

  const toBottom = useCallback(() => {
    const list = ref.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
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
      toBottom();
    } else {
      setUnseen(true);
    }
  }, [newest, toBottom]);

  return { ref, onScroll, unseen, toBottom };
}
