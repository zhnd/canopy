import { useQuery } from "@tanstack/react-query";

import { queries } from "@/api";
import { useNavigate } from "@/lib/state/location";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useEditorTabs } from "../../editor-store";
import { hasSource, previewKind } from "../../libs";
import { lineParam, useFileParams, useOpenDiff, useOpenFile } from "../../navigation";
import type { LineRange } from "../../viewer";
import type { Mode } from "./types";

export function useService() {
  const worktree = useOpenWorktree();
  const { path, lines, oldPath, diff, source } = useFileParams();
  const navigate = useNavigate();
  const changes = useQuery(queries.changes(worktree));
  const changed = new Map((changes.data ?? []).map((c) => [c.path, c.kind]));
  const change = changes.data?.find((c) => c.path === path);
  const showDiff = diff && !!change;
  // images, PDFs, Markdown and SVG show as what they are; Markdown and SVG can switch to their source
  const kind = path ? previewKind(path) : null;
  const mode: Mode = showDiff ? "diff" : kind && !(source && hasSource(kind)) ? "preview" : "source";
  const modes: Mode[] = [
    ...(kind ? (["preview"] as const) : []),
    ...(!kind || hasSource(kind) ? (["source"] as const) : []),
    ...(change ? (["diff"] as const) : []),
  ];
  const setMode = (next: Mode) => {
    if (!path) return;
    if (next === "diff") return change && openDiff(path, change.old_path);
    navigate({ diff: null, oldPath: null, source: next === "source" && kind ? "1" : null });
  };
  const tabs = useEditorTabs(worktree, path);
  const openFile = useOpenFile();
  const openDiff = useOpenDiff();

  const closeTab = (closing: string) => {
    const next = tabs.close(closing);
    if (next !== undefined) navigate({ path: next, line: null, oldPath: null, diff: null, source: null });
  };

  const closeAll = () => {
    tabs.closeAll();
    navigate({ path: null, line: null, oldPath: null, diff: null, source: null });
  };

  const selectLines = (r: LineRange | null) => navigate({ line: lineParam(r) });

  return {
    worktree,
    path,
    lines,
    oldPath,
    changes: changes.data ?? [],
    changed,
    change,
    kind,
    mode,
    modes,
    setMode,
    tabs,
    openFile,
    openDiff,
    closeTab,
    closeAll,
    selectLines,
  };
}
