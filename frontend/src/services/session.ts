import type { Session } from './types';

const KEY = 'krikbuzz.session';

let current: Session | null = read();
const listeners = new Set<() => void>();

function read(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
  } catch {
    return null;
  }
}

/** The signed-in fan, kept across reloads. */
export const session = {
  get: () => current,

  set(next: Session | null) {
    current = next;
    try {
      if (next) {
        localStorage.setItem(KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(KEY);
      }
    } catch {
      // Private windows can refuse storage. The session then lasts until the page is closed.
    }
    listeners.forEach((listener) => listener());
    // So page furniture like the support prompt can react to fans coming and going.
    window.dispatchEvent(new Event('krikbuzz:session'));
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
