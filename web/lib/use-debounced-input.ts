import { useEffect, useEffectEvent, useRef, useState } from "react";

/**
 * Text box state that commits to its owner only after typing pauses, so each
 * keystroke re-renders the box alone, not the list it filters.
 *
 * `value` is the committed text (from a store); when it changes from outside
 * (another control sets the query), the box follows. Returns the text, its
 * setter, and `flush` to commit at once (Enter).
 */
export function useDebouncedInput(value: string, commit: (text: string) => void, ms = 250) {
  const [text, setText] = useState(value);
  const committed = useRef(value);

  useEffect(() => {
    if (value === committed.current) return;
    committed.current = value;
    setText(value);
  }, [value]);

  const onCommit = useEffectEvent((t: string) => {
    committed.current = t;
    commit(t);
  });
  useEffect(() => {
    if (text === committed.current) return;
    const t = setTimeout(() => onCommit(text), ms);
    return () => clearTimeout(t);
  }, [text, ms]);

  const flush = (next = text) => {
    setText(next);
    committed.current = next;
    commit(next);
  };
  return [text, setText, flush] as const;
}
