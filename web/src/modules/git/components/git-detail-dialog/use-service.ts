import { useWorktree } from "@/modules/workbench/worktree";

import { useCloseDetail, useDetailParams } from "../../navigation";

export function useService() {
  const { wt } = useWorktree();
  const { commit, cpath, rev, compare, committedOnly } = useDetailParams();
  const close = useCloseDetail();
  const open = !!wt && (!!commit || (!!rev && !!cpath) || (!!compare && !!cpath));
  const onOpenChange = (o: boolean) => !o && close();
  return { wt, commit, cpath, rev, compare, committedOnly, open, onOpenChange };
}
