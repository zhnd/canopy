import { type FocusEvent, type KeyboardEvent, useEffect, useRef } from "react";

import { useDebouncedInput } from "@/lib/use-debounced-input";

import { updateSearch, useSearch, useSearchFocus } from "../../search-store";

export function useService(worktree: string) {
  const ref = useRef<HTMLInputElement>(null);
  const focusRequest = useSearchFocus((s) => s.n);
  useEffect(() => {
    if (focusRequest) ref.current?.select();
  }, [focusRequest]);
  const q = useSearch(worktree, (s) => s.q);
  const [text, setText, flush] = useDebouncedInput(q, (next) => updateSearch(worktree, { q: next }), 200);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => e.key === "Enter" && flush();
  const onFocus = (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select();
  return { ref, text, setText, onKeyDown, onFocus };
}
