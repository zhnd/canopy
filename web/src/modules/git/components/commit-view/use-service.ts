import { type FileDiffMetadata, parsePatchFiles } from "@pierre/diffs";
import type { CodeViewDiffItem } from "@pierre/diffs/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { type PanelImperativeHandle, useDefaultLayout } from "react-resizable-panels";

import { api, keys } from "@/api";
import { diffSignature, diffVersion, lineDiffType } from "@/lib/diff-options";
import { useCodeThemeType } from "@/lib/highlight";
import { layoutStorage, useCodeLineHeight, usePreferences } from "@/lib/state/preferences";
import { COMMIT_DIFF_LAYOUTS, useDiffStyle } from "@/modules/files/components/diff-viewer";
import { useOpenFile } from "@/modules/files/navigation";
import { useFindShortcut, type ViewerHandle } from "@/modules/files/viewer";

import { diffStats } from "../../libs";
import { useCloseDetail, useOpenCommit } from "../../navigation";
import { useFileView } from "../../use-file-view";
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
  // the diff settings: git computes this patch, so it is asked for them
  const ignoreWhitespace = usePreferences((s) => s.diffIgnoreWhitespace);
  const setPreference = usePreferences((s) => s.set);
  const toggleIgnoreWhitespace = () => setPreference("diffIgnoreWhitespace", !ignoreWhitespace);
  const context = usePreferences((s) => s.diffContext);
  const inline = lineDiffType(usePreferences((s) => s.diffInline));
  const indicators = usePreferences((s) => s.diffIndicators);
  const opts = { diffIgnoreWhitespace: ignoreWhitespace, diffContext: context };
  const signature = diffSignature(opts);
  // other diff options replace the shown files: CodeView keeps an item until its version changes
  const version = diffVersion(0, opts);
  const patch = useQuery({
    queryKey: keys.patch(worktree, sha, signature),
    queryFn: ({ signal }) => api.patch(worktree, sha, { ignoreWhitespace, context }, signal),
  });
  // same preference as every other diff: two columns unless the reader chose unified
  const [preferred, setStyle] = useDiffStyle();
  // the whole commit is one list of diffs: the fluid layout's free columns show one file at a time, so two columns here
  const style: "split" | "unified" = preferred === "unified" ? "unified" : "split";
  const onStyleChange = (v: string) => {
    if (!v) return;
    setStyle(v as "split" | "unified");
  };

  const items = useMemo((): CodeViewDiffItem[] => {
    if (!patch.data) return [];
    const files = parsePatchFiles(patch.data.patch, { cacheKeyPrefix: `${worktree}:${sha}:${signature}` }).flatMap(
      (p) => p.files,
    );
    // big commits: start collapsed so the page opens instantly
    const collapse = files.length > 30;
    return files.map((fileDiff) => ({ id: fileDiff.name, type: "diff", fileDiff, collapsed: collapse, version }));
  }, [patch.data, worktree, sha, signature, version]);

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

  const [activeFile, setActiveFile] = useState<string | null>(focusPath ?? null);
  const [fileView, setFileView] = useFileView();
  const layout = useDefaultLayout({ id: "commit-dialog", storage: layoutStorage, onlySaveAfterUserInteractions: true });
  const filesPanel = useRef<PanelImperativeHandle | null>(null);
  const [filesCollapsed, setFilesCollapsed] = useState(false);
  const toggleFiles = () => {
    const p = filesPanel.current;
    if (!p) return;
    if (p.isCollapsed()) p.expand();
    else p.collapse();
  };
  const { add, del } = diffStats(detail.data?.files ?? []);

  const scrollToFile = (path: string) => {
    setActiveFile(path);
    handle.current?.scrollTo({ type: "item", id: path, align: "start", behavior: "smooth" });
  };

  const lineHeight = useCodeLineHeight();
  const themeType = useCodeThemeType();
  return {
    inline,
    indicators,
    lineHeight,
    themeType,
    handle,
    setScroller,
    onOpenCommit,
    onOpenFile,
    onClose,
    wrap,
    toggleWrap,
    ignoreWhitespace,
    toggleIgnoreWhitespace,
    detail,
    patch,
    style,
    layouts: COMMIT_DIFF_LAYOUTS,
    onStyleChange,
    items,
    loadDiffFiles,
    scrollToFile,
    activeFile,
    fileView,
    setFileView,
    layout,
    filesPanel,
    filesCollapsed,
    setFilesCollapsed,
    toggleFiles,
    add,
    del,
  };
}
