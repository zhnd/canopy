import type { CodeViewFileItem, SelectedLineRange } from "@pierre/diffs/react";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { api, type FileContent, keys } from "@/api";
import { useCodeThemeType } from "@/lib/highlight";
import { useCodeLineHeight, usePreferences } from "@/lib/state/preferences";

import { useGoToDefinition } from "../../definition";
import { unrenderable } from "../../libs";
import { useLineBlame } from "../../line-blame-store";
import { useFindShortcut, type ViewerHandle } from "../../viewer";
import type { Props } from "./types";

export function useService({ worktree, path, lines = null, onSelectLines, source }: Props) {
  const handle = useRef<ViewerHandle | null>(null);
  const goToDefinition = useGoToDefinition(worktree);
  // the line under the pointer, for the status bar's blame of the working file
  const setHoverLine = useLineBlame((s) => s.setHoverLine);
  const onLineHover = source ? () => {} : setHoverLine;
  // blame and "source / changes" only make sense for the working copy
  const blame = usePreferences((s) => s.blame);
  const wrap = usePreferences((s) => s.wrap);
  const blameOn = blame && !source;
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const q = useQuery({
    queryKey: source?.queryKey ?? keys.file(worktree, path),
    queryFn: ({ signal }): Promise<FileContent | null> =>
      source ? source.load(signal) : api.file(worktree, path, signal),
  });

  const items = useMemo((): CodeViewFileItem[] => {
    if (q.data?.kind !== "text") return [];
    return [
      {
        id: path,
        type: "file",
        // new cacheKey per fetched version, so the worker never serves stale tokens
        file: { name: path, contents: q.data.content, cacheKey: `${worktree}:${path}:${q.dataUpdatedAt}` },
        version: q.dataUpdatedAt,
      },
    ];
  }, [q.data, q.dataUpdatedAt, worktree, path]);

  // A selection the user just made by clicking line numbers: mirror it in the
  // URL, but don't scroll to it (it is already where they clicked).
  const userPick = useRef<string | null>(null);
  const onLineSelected = useCallback(
    (range: SelectedLineRange | null) => {
      const r = range ? { start: Math.min(range.start, range.end), end: Math.max(range.start, range.end) } : null;
      userPick.current = r ? `${r.start}-${r.end}` : null;
      onSelectLines?.(r);
    },
    [onSelectLines],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: the range's numbers, not the object the URL parse makes each render
  useEffect(() => {
    const h = handle.current;
    if (!h || !items.length) return;
    if (!lines) {
      h.clearSelectedLines();
      return;
    }
    if (userPick.current === `${lines.start}-${lines.end}`) return;
    // next frame: CodeView lays the item out after the items prop lands
    const raf = requestAnimationFrame(() => {
      h.setSelectedLines({ id: path, range: lines });
      h.scrollTo({ type: "line", id: path, lineNumber: lines.start, align: "center" });
    });
    return () => cancelAnimationFrame(raf);
  }, [path, lines?.start, lines?.end, items]);

  const reason = q.data ? unrenderable(q.data) : null;
  const lineCount = q.data?.kind === "text" ? q.data.content.split("\n").length : null;
  useFindShortcut(handle, scroller);

  const lineHeight = useCodeLineHeight();
  const themeType = useCodeThemeType();
  return {
    lineHeight,
    themeType,
    handle,
    goToDefinition,
    onLineHover,
    wrap,
    blameOn,
    scroller,
    setScroller,
    q,
    items,
    onLineSelected,
    reason,
    lineCount,
    lines,
  };
}
