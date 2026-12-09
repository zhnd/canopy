import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { queries } from "@/api";
import { useUrl } from "@/lib/url";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useEditorTabs } from "../../editor-store";
import { lineParam, useFileParams, useOpenDiff, useOpenFile } from "../../navigation";
import type { LineRange } from "../../viewer";

export function useService() {
  const wt = useOpenWorktree();
  const { path, lines, oldPath, diff } = useFileParams();
  const router = useRouter();
  const url = useUrl();
  const changes = useQuery(queries.changes(wt));
  const changed = new Map((changes.data ?? []).map((c) => [c.path, c.kind]));
  const change = changes.data?.find((c) => c.path === path);
  const showDiff = diff && !!change;
  const tabs = useEditorTabs(wt, path);
  const openFile = useOpenFile();
  const openDiff = useOpenDiff();

  const closeTab = (closing: string) => {
    const next = tabs.close(closing);
    if (next !== undefined) router.push(url({ path: next, line: null, old: null, diff: null }), { scroll: false });
  };

  const closeAll = () => {
    tabs.closeAll();
    router.push(url({ path: null, line: null, old: null, diff: null }), { scroll: false });
  };

  // a click on a line number is UI state, not a navigation: the
  // native History API, which Next.js passes to useSearchParams
  const selectLines = (r: LineRange | null) => window.history.replaceState(null, "", url({ line: lineParam(r) }));

  return {
    wt,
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
