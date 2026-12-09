import type { KeyboardEvent } from "react";

import { useDebouncedInput } from "@/lib/use-debounced-input";

import { updateGitView, useGitView } from "../../git-view-store";

export function useService({ wt }: { wt: string }) {
  const query = useGitView(wt, (s) => s.graphQuery);
  const [text, setText, flush] = useDebouncedInput(query, (graphQuery) => updateGitView(wt, { graphQuery }), 300);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") flush();
    if (e.key === "Escape") flush("");
  };
  const clear = () => flush("");
  return { text, setText, onKeyDown, clear };
}
