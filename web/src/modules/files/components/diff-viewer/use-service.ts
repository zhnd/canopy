import type { SelectedLineRange } from "@pierre/diffs";
import type { CodeViewDiffItem } from "@pierre/diffs/react";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { api, type FileContent, keys } from "@/api";
import { diffFiles, diffSignature, lineDiffType } from "@/lib/diff-options";
import { useCodeThemeType } from "@/lib/highlight";
import { type Preferences, useCodeLineHeight, usePreferences } from "@/lib/state/preferences";

import { useGoToDefinition } from "../../definition";
import { useDiffNav } from "../../diff-nav-store";
import { previewKind, unrenderable } from "../../libs";
import { useFindShortcut, type ViewerHandle } from "../../viewer";
import { changeStops } from "./libs";
import type { Props, Unchanged } from "./types";

/** Two columns unless the reader chose unified; shared by every diff. */
export function useDiffStyle() {
  const style = usePreferences((s) => s.diffStyle);
  const set = usePreferences((s) => s.set);
  return [style, (v: Preferences["diffStyle"]) => set("diffStyle", v)] as const;
}

export function useService({ worktree, path, oldPath, source, dialog, comments, placeholder }: Props) {
  const handle = useRef<ViewerHandle | null>(null);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  useFindShortcut(handle, scroller);
  const goToDefinition = useGoToDefinition(worktree);
  const [style, setStyle] = useDiffStyle();
  const wrap = usePreferences((s) => s.wrap);
  const ignoreWhitespace = usePreferences((s) => s.diffIgnoreWhitespace);
  const setPreference = usePreferences((s) => s.set);
  const toggleIgnoreWhitespace = () => setPreference("diffIgnoreWhitespace", !ignoreWhitespace);
  const context = usePreferences((s) => s.diffContext);
  const inline = lineDiffType(usePreferences((s) => s.diffInline));
  const indicators = usePreferences((s) => s.diffIndicators);
  const q = useQuery({
    queryKey: source?.queryKey ?? keys.diff(worktree, path),
    queryFn: () => (source ? source.load() : api.diff(worktree, path, oldPath)),
  });

  // the diff settings change the diff, so they are part of its cache keys
  const signature = diffSignature({ diffIgnoreWhitespace: ignoreWhitespace, diffContext: context });
  // diffs of one path from other sources (a commit, an earlier review) must not share highlight caches
  const sourceKey = source ? JSON.stringify(source.queryKey) : "worktree";
  // the highlight caches' version of this diff's content
  const version = `${sourceKey}:${q.dataUpdatedAt}:${signature}`;
  const fileDiff = useMemo(() => {
    const changes = q.data?.changes;
    if (!q.data || !changes || unrenderable(q.data.old) || unrenderable(q.data.new)) return undefined;
    const text = (c: FileContent | null) => (c?.kind === "text" ? c.content : "");
    const v = `${sourceKey}:${q.dataUpdatedAt}`;
    return diffFiles(
      { name: oldPath ?? path, contents: text(q.data.old), cacheKey: `${worktree}:old:${path}:${v}:${signature}` },
      { name: path, contents: text(q.data.new), cacheKey: `${worktree}:new:${path}:${v}:${signature}` },
      changes,
      { diffIgnoreWhitespace: ignoreWhitespace, diffContext: context },
    );
  }, [q.data, q.dataUpdatedAt, sourceKey, worktree, path, oldPath, signature, ignoreWhitespace, context]);

  // CodeView keeps an item it shows until the item's version changes: count every
  // change of the diff (new data, other diff settings) or of its comments
  const contentKey = `${q.dataUpdatedAt}:${signature}:${comments?.signature ?? ""}`;
  const [revision, setRevision] = useState({ key: contentKey, n: 1 });
  if (revision.key !== contentKey) setRevision({ key: contentKey, n: revision.n + 1 });
  const annotations = comments?.annotations;
  const items = useMemo(
    (): CodeViewDiffItem[] =>
      fileDiff ? [{ id: path, type: "diff", fileDiff, annotations, version: revision.n }] : [],
    [fileDiff, annotations, revision.n, path],
  );

  // The gutter "+" comments on the selected lines when there are some (a drag selects them),
  // else on the hovered one. A comment's lines stay selected afterwards, so the next "+"
  // would reuse them: clear the selection once the library is done with the click.
  const onGutterUtilityClick =
    comments && fileDiff
      ? (range: SelectedLineRange) => {
          comments.onAdd(range, fileDiff);
          requestAnimationFrame(() => handle.current?.setSelectedLines(null));
        }
      : undefined;

  // a raster image is compared as pictures, not bytes: the worktree against HEAD,
  // or the blobs a source names (a commit, a comparison)
  const image = useMemo(() => {
    if (!q.data || previewKind(path) !== "image" || (source && !source.images)) return null;
    const version = q.dataUpdatedAt;
    const old = source?.images?.old;
    const neu = source?.images?.new;
    const before = oldPath ?? path;
    return {
      oldUrl: !q.data.old
        ? null
        : old
          ? api.rawUrl(worktree, before, { oid: old })
          : api.rawUrl(worktree, before, { revision: "HEAD", version }),
      newUrl: !q.data.new
        ? null
        : neu
          ? api.rawUrl(worktree, path, { oid: neu })
          : api.rawUrl(worktree, path, { version }),
    };
  }, [q.data, q.dataUpdatedAt, source, worktree, path, oldPath]);
  const reason = q.data && !image ? (unrenderable(q.data.old) ?? unrenderable(q.data.new)) : null;
  // computed and showable: a diff still loading, unviewable or failed has no change stops either
  const ready = !!fileDiff && !reason && !q.error && !placeholder;
  const stops = useMemo(() => (placeholder ? [] : changeStops(fileDiff)), [fileDiff, placeholder]);
  // A diff with no hunk draws nothing in any layout: say why instead of a blank page.
  const unchanged = useMemo((): Unchanged | null => {
    if (!ready || !fileDiff || fileDiff.hunks.length > 0 || !q.data) return null;
    if (ignoreWhitespace && (q.data.changes?.exact.length ?? 0) > 0) return "whitespace";
    if (!q.data.old) return "created";
    if (!q.data.new) return "removed";
    if (oldPath && oldPath !== path) return "renamed";
    return "same";
  }, [ready, fileDiff, q.data, ignoreWhitespace, oldPath, path]);
  const stats = useMemo(() => {
    if (!fileDiff) return null;
    let add = 0;
    let del = 0;
    for (const h of fileDiff.hunks) {
      add += h.additionLines;
      del += h.deletionLines;
    }
    return { add, del, created: !q.data?.old, removed: !q.data?.new };
  }, [fileDiff, q.data]);

  // Change navigation: F7 / ⇧F7 (VS Code) and the ↑↓ buttons.
  // back to "no change selected" when the diff changes (React docs: adjust state while rendering, not in an effect)
  const [at, setAt] = useState(-1);
  const [atFor, setAtFor] = useState(fileDiff);
  if (atFor !== fileDiff) {
    setAtFor(fileDiff);
    setAt(-1);
  }
  // the fluid layout has its own columns: it scrolls to the change it is asked for
  const fluid = style === "fluid";
  const [fluidTarget, setFluidTarget] = useState<{ index: number; seq: number } | null>(null);
  const [fluidLineTarget, setFluidLineTarget] = useState<{
    line: number;
    side: "additions" | "deletions";
    seq: number;
  } | null>(null);
  const go = useCallback(
    (dir: 1 | -1) => {
      if (!stops.length) return;
      const next = at < 0 ? (dir === 1 ? 0 : stops.length - 1) : (at + dir + stops.length) % stops.length;
      setAt(next);
      if (fluid) {
        setFluidTarget((t) => ({ index: next, seq: (t?.seq ?? 0) + 1 }));
        return;
      }
      const s = stops[next];
      handle.current?.scrollTo({ type: "line", id: path, lineNumber: s.line, side: s.side, align: "center" });
      handle.current?.setSelectedLines({ id: path, range: { start: s.line, end: s.line, side: s.side } });
    },
    [stops, at, path, fluid],
  );
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F7" || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      go(e.shiftKey ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // in the main area, the change review's n / p step through this diff and "open file" keeps the current changed line
  const activeLine = stops[Math.max(at, 0)]?.line ?? null;
  useEffect(() => {
    if (dialog) return;
    const { setGo, clearGo, setCurrentLine } = useDiffNav.getState();
    setGo(go);
    setCurrentLine(activeLine);
    return () => {
      clearGo(go);
      setCurrentLine(null);
    };
  }, [dialog, go, activeLine]);

  // respond to explicit line jumps (e.g. clicking a review comment in CommentsPanel)
  const jumpTarget = useDiffNav((s) => s.jumpTarget);
  useEffect(() => {
    if (dialog || !jumpTarget || jumpTarget.path !== path || !fileDiff) return;
    const { line, side, seq } = jumpTarget;
    useDiffNav.getState().clearJump(seq);
    if (fluid) {
      setFluidLineTarget({ line, side, seq });
      return;
    }
    requestAnimationFrame(() => {
      handle.current?.scrollTo({ type: "line", id: path, lineNumber: line, side, align: "center" });
      handle.current?.setSelectedLines({ id: path, range: { start: line, end: line, side } });
    });
  }, [dialog, jumpTarget, path, fileDiff, fluid]);

  const lineHeight = useCodeLineHeight();
  const themeType = useCodeThemeType();
  return {
    handle,
    setScroller,
    goToDefinition,
    style,
    setStyle,
    wrap,
    ignoreWhitespace,
    toggleIgnoreWhitespace,
    unchanged,
    lineHeight,
    themeType,
    inline,
    indicators,
    q,
    items,
    onGutterUtilityClick,
    reason,
    image,
    fluid,
    fluidTarget,
    fluidLineTarget,
    fileDiff,
    version,
    stops,
    stats,
    at,
    go,
  };
}
