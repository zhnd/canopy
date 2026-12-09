import { useQuery } from "@tanstack/react-query";

import { queries } from "@/api";

import { useGoTo } from "../../navigation";
import { useWorktree } from "../../worktree";

export function useService() {
  const { project, worktree } = useWorktree();
  const goTo = useGoTo();
  const onProject = (id: string | null) => goTo(id ? { project: id } : null);
  const onWorktree = (path: string) => project && goTo({ project, worktree: path });
  const upstream = useQuery({ ...queries.repo(worktree ?? ""), enabled: !!worktree }).data?.upstream ?? null;
  return { project, worktree, onProject, onWorktree, upstream };
}
