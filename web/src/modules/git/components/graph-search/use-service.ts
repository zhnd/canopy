import type { KeyboardEvent } from "react";

import { useDebouncedInput } from "@/lib/use-debounced-input";

import { updateGitView, useGitView } from "../../git-view-store";

export function useService({ worktree }: { worktree: string }) {
  const query = useGitView(worktree, (s) => s.graphQuery);
  const [text, setText, flush] = useDebouncedInput(query, (graphQuery) => updateGitView(worktree, { graphQuery }), 300);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") flush();
    if (e.key === "Escape") flush("");
  };
  const clear = () => flush("");
  return { text, setText, onKeyDown, clear };
}
