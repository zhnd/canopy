import { type FileDiffMetadata, parsePatchFiles } from "@pierre/diffs";
import type { CodeViewDiffItem } from "@pierre/diffs/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { api, keys } from "@/api";
import { usePreferences } from "@/lib/state/preferences";
import { useDiffStyle } from "@/modules/files/components/diff-viewer";
import { useOpenFile } from "@/modules/files/navigation";
import { useFindShortcut, type ViewerHandle } from "@/modules/files/viewer";

import { useCloseDetail, useOpenCommit } from "../../navigation";
import type { Props } from "./types";

export function useService({ worktree, sha, focusPath }: Props) {
  const handle = useRef<ViewerHandle | null>(null);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  useFindShortcut(handle, scroller);
  const openCommit = useOpenCommit();
  const onOpenCommit = (other: string) => openCommit(other);
  const openFile = useOpenFile();
  const onOpenFile = (path: string) => openFile(path);
  const onClose = useCloseDetail();
  const wrap = usePreferences((s) => s.wrap);
  const toggleWrap = usePreferences((s) => s.toggleWrap);
  const detail = useQuery({
    queryKey: keys.commit(worktree, sha),
    queryFn: ({ signal }) => api.commit(worktree, sha, signal),
  });
  const patch = useQuery({
    queryKey: keys.patch(worktree, sha),
    queryFn: ({ signal }) => api.patch(worktree, sha, signal),
  });
  // same preference as every other diff: two columns unless the reader chose unified
  const [style, setStyle] = useDiffStyle();
  const onStyleChange = (v: string) => {
    if (!v) return;
    setStyle(v as "split" | "unified");
  };

  const items = useMemo((): CodeViewDiffItem[] => {
    if (!patch.data) return [];
    const files = parsePatchFiles(patch.data.patch, { cacheKeyPrefix: `${worktree}:${sha}` }).flatMap((p) => p.files);
    // big commits: start collapsed so the page opens instantly
    const collapse = files.length > 30;
    return files.map((fileDiff) => ({ id: fileDiff.name, type: "diff", fileDiff, collapsed: collapse }));
  }, [patch.data, worktree, sha]);

  // focus a file (from file history) once its diff exists
  useEffect(() => {
    if (!focusPath || !items.some((i) => i.id === focusPath)) return;
    const raf = requestAnimationFrame(() => handle.current?.scrollTo({ type: "item", id: focusPath, align: "start" }));
    return () => cancelAnimationFrame(raf);
  }, [focusPath, items]);

  // Patch diffs only carry the changed hunks. When the reader expands a
  // collapsed region, load both full versions by blob id (--full-index).
  const loadDiffFiles = useMemo(() => {
    const text = async (oid: string | undefined) => {
      if (!oid || /^0+$/.test(oid)) return "";
      const c = await api.blob(worktree, oid);
      return c.kind === "text" ? c.content : "";
    };
    return async (d: FileDiffMetadata) => {
      const [oldText, newText] = await Promise.all([text(d.prevObjectId), text(d.newObjectId)]);
      return {
        oldFile: { name: d.prevName ?? d.name, contents: oldText, cacheKey: `${worktree}:blob:${d.prevObjectId}` },
        newFile: { name: d.name, contents: newText, cacheKey: `${worktree}:blob:${d.newObjectId}` },
      };
    };
  }, [worktree]);

  const scrollToFile = (path: string) =>
    handle.current?.scrollTo({ type: "item", id: path, align: "start", behavior: "smooth" });

  return {
    handle,
    setScroller,
    onOpenCommit,
    onOpenFile,
    onClose,
    wrap,
    toggleWrap,
    detail,
    patch,
    style,
    onStyleChange,
    items,
    loadDiffFiles,
    scrollToFile,
  };
}
