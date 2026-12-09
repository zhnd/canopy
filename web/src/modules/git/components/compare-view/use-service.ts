import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { api, keys, queries } from "@/api";
import { useUrl } from "@/lib/url";
import { useOpenWorktree } from "@/modules/workbench/worktree";

import { diffStats } from "../../libs";
import { useDetailParams, useGitActions } from "../../navigation";
import { useFileView } from "../../use-file-view";

export function useService() {
  const wt = useOpenWorktree();
  const actions = useGitActions();
  const router = useRouter();
  const url = useUrl();
  const detail = useDetailParams();
  // the base and "committed only" are in the URL (`cmp`, `cmpc`), with the file open from it (`cpath`)
  const compare = { base: detail.compare, committedOnly: detail.committedOnly };
  const onCompare = (c: { base: string | null; committedOnly: boolean }) =>
    router.replace(url({ cmp: c.base, cmpc: c.committedOnly ? "1" : null }), { scroll: false });
  const selectedPath = detail.compare && !detail.commit ? detail.cpath : null;
  const onOpenFile = (base: string, path: string) =>
    router.push(url({ cmp: base, cpath: path, commit: null }), { scroll: false });
  const repo = useQuery(queries.repo(wt));
  const base = compare.base ?? repo.data?.default_base ?? null;
  const worktree = !compare.committedOnly;
  const q = useQuery({
    queryKey: keys.compare(wt, base ?? "", worktree),
    queryFn: ({ signal }) => api.compare(wt, base!, worktree, signal),
    enabled: !!base,
    retry: false,
  });
  const [view, setView] = useFileView();
  const d = q.data;
  const { add, del } = diffStats(d?.files ?? []);
  const suggestions = [repo.data?.default_base].filter((x): x is string => !!x);
  const onBaseChange = (b: string) => onCompare({ ...compare, base: b });
  const onWorktreeChange = (on: boolean) => onCompare({ ...compare, base, committedOnly: !on });

  return {
    wt,
    actions,
    selectedPath,
    onOpenFile,
    repoLoading: repo.isLoading,
    base,
    worktree,
    error: q.error,
    d,
    view,
    setView,
    add,
    del,
    suggestions,
    onBaseChange,
    onWorktreeChange,
  };
}
