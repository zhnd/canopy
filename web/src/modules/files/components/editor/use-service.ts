import { useQuery } from "@tanstack/react-query";

import { queries } from "@/api";
import { useNavigate } from "@/lib/state/location";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useEditorTabs } from "../../editor-store";
import { lineParam, useFileParams, useOpenDiff, useOpenFile } from "../../navigation";
import type { LineRange } from "../../viewer";

export function useService() {
  const worktree = useOpenWorktree();
  const { path, lines, oldPath, diff } = useFileParams();
  const navigate = useNavigate();
  const changes = useQuery(queries.changes(worktree));
  const changed = new Map((changes.data ?? []).map((c) => [c.path, c.kind]));
  const change = changes.data?.find((c) => c.path === path);
  const showDiff = diff && !!change;
  const tabs = useEditorTabs(worktree, path);
  const openFile = useOpenFile();
  const openDiff = useOpenDiff();

  const closeTab = (closing: string) => {
    const next = tabs.close(closing);
    if (next !== undefined) navigate({ path: next, line: null, oldPath: null, diff: null });
  };

  const closeAll = () => {
    tabs.closeAll();
    navigate({ path: null, line: null, oldPath: null, diff: null });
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
    showDiff,
    tabs,
    openFile,
    openDiff,
    closeTab,
    closeAll,
    selectLines,
  };
}
