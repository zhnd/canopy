import { useQuery } from "@tanstack/react-query";

import { queries } from "@/api";
import { useQuickOpenStore } from "@/modules/files/quick-open-store";
import { useSettingsStore } from "@/modules/settings/settings-store";

import { useGoTo } from "../../navigation";
import { useProjectEntry } from "../../projects-store";
import { useWorktree } from "../../worktree";

export function useService() {
  const { project, worktree } = useWorktree();
  const goTo = useGoTo();
  const onProject = (id: string | null) => goTo(id ? { project: id } : null);
  const onWorktree = (path: string) => project && goTo({ project, worktree: path });
  const entry = useProjectEntry(project);
  // a project the server could not find has no worktrees to list
  const found = !!entry && !entry.error;
  const upstream = useQuery({ ...queries.repo(worktree ?? ""), enabled: !!worktree }).data?.upstream ?? null;
  const showQuickOpen = useQuickOpenStore((s) => s.show);
  const showSettings = useSettingsStore((s) => s.show);
  return {
    project,
    worktree,
    onProject,
    onWorktree,
    upstream,
    found,
    showQuickOpen: () => showQuickOpen(),
    showSettings: () => showSettings(),
  };
}
