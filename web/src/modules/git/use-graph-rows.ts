import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { api, keys, type LogFilter, type LogScope } from "@/api";

import { layoutPages, REF_COLOR, REMOTE_REF_COLOR } from "./graph";

/** Log pages for a scope + filter, laid out as graph rows. */
export function useGraphRows(worktree: string, scope: LogScope, filter: LogFilter) {
  const q = useInfiniteQuery({
    queryKey: keys.log(worktree, scope, filter),
    queryFn: ({ pageParam, signal }) => api.log(worktree, scope, pageParam, filter, signal),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.more ? all.reduce((n, p) => n + p.commits.length, 0) : undefined),
  });
  const upstream = q.data?.pages[0]?.upstream ?? null;
  const rows = useMemo(() => {
    const pages = q.data?.pages.map((p) => p.commits) ?? [];
    // the current branch is on the first page that has HEAD (usually the first)
    let head: string | undefined;
    for (const commits of pages) {
      head = commits.find((c) => c.refs.some((r) => r.kind === "head"))?.refs.find((r) => r.kind === "head")?.name;
      if (head) break;
    }
    const colors = new Map<string, string>();
    if (head) colors.set(head, REF_COLOR);
    if (upstream) colors.set(upstream, REMOTE_REF_COLOR);
    // only pages not laid out before are computed (see layoutPages)
    return layoutPages(pages, colors);
  }, [q.data, upstream]);
  return { q, rows };
}
