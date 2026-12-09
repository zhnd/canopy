import { useDeferredValue, useMemo, useState } from "react";

import { usePreferences } from "@/lib/state/preferences";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { useGitActions, useShowInGraph } from "../../navigation";
import type { RepoActions, Section } from "./types";

function useOpenSections() {
  const list = usePreferences((s) => s.repoSections);
  const toggleSection = usePreferences((s) => s.toggleRepoSection);
  const open = useMemo(() => new Set(list as Section[]), [list]);
  const toggle = (s: Section) => toggleSection(s);
  return [open, toggle] as const;
}

export function useService() {
  const worktree = useOpenWorktree();
  const actions: RepoActions = { ...useGitActions(), showInGraph: useShowInGraph() };
  const [open, toggle] = useOpenSections();
  const [filter, setFilter] = useState("");
  const q = useDeferredValue(filter.trim());
  return { worktree, actions, open, toggle, filter, setFilter, q };
}
