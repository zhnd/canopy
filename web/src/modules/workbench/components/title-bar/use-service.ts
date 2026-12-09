import { useQuery } from "@tanstack/react-query";

import { queries } from "@/api";

import { useGoTo } from "../../navigation";
import { useWorktree } from "../../worktree";

export function useService() {
  const { project, wt } = useWorktree();
  const goTo = useGoTo();
  const onProject = (id: string | null) => goTo(id ? { project: id } : null);
  const onWorktree = (path: string) => project && goTo({ project, wt: path });
  const changeCount = useQuery({ ...queries.changes(wt ?? ""), enabled: !!wt }).data?.length ?? 0;
  const upstream = useQuery({ ...queries.repo(wt ?? ""), enabled: !!wt }).data?.upstream ?? null;
  return { project, wt, onProject, onWorktree, changeCount, upstream };
}
