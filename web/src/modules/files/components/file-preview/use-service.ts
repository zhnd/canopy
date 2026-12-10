import { useQuery } from "@tanstack/react-query";
import { type SyntheticEvent, useState } from "react";

import { api, keys } from "@/api";
import { useTouches } from "@/modules/workbench/activity";

import type { Props } from "./types";

export function useService({ worktree, path, kind }: Props) {
  // the same query as the source view: the size for the header and the text of a Markdown file
  const q = useQuery({
    queryKey: keys.file(worktree, path),
    queryFn: ({ signal }) => api.file(worktree, path, signal),
  });
  // the URL changes only when the change stream says this file changed, not on every
  // refetch (a reconnect's resync would reload the PDF viewer back to page 1)
  const touchedAt = useTouches(worktree).find((t) => t.path === path)?.at;
  const url = q.data ? api.rawUrl(worktree, path, { version: touchedAt }) : null;
  const markdown = kind === "markdown" && q.data?.kind === "text" ? q.data.content : null;

  // an image fits the pane, or shows at its own size (click toggles)
  const [fit, setFit] = useState(true);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  // the URL that failed: a new version (the file was rewritten) tries again
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const onImageLoad = (e: SyntheticEvent<HTMLImageElement>) =>
    setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight });

  return {
    q,
    url,
    markdown,
    fit,
    toggleFit: () => setFit((f) => !f),
    size,
    broken: url !== null && brokenUrl === url,
    onImageLoad,
    onImageError: () => setBrokenUrl(url),
  };
}
