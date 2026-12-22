/** Small values this browser remembers between visits. */
export interface Kept<T> {
  get(): T;
  set(value: T): void;
  subscribe(onChange: () => void): () => void;
}

/** `read` turns whatever was stored, or nothing, into a value that is valid. */
export function kept<T>(key: string, read: (stored: unknown) => T): Kept<T> {
  const listeners = new Set<() => void>();
  let value: T | undefined;

  const stored = () => {
    try {
      return JSON.parse(window.localStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  };

  return {
    get: () => (value ??= read(stored())),
    set(next) {
      value = next;
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // A browser that stores nothing: it lasts until the page is closed.
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(onChange) {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };
}
