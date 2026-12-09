import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { api, keys } from "@/api";

import { LOCAL_PAGE } from "./constants";
import type { Props } from "./types";

export function useService({ worktree, q }: Props) {
  const r = useQuery({
    queryKey: keys.branches(worktree),
    queryFn: ({ signal }) => api.branches(worktree, signal),
    staleTime: 30_000,
  });
  const [limit, setLimit] = useState(LOCAL_PAGE);
  const all = r.data ?? [];
  const lower = q.toLowerCase();
  // current branch first, then the rest by recency (server order)
  const list = all
    .filter((b) => !lower || b.name.toLowerCase().includes(lower))
    .sort((a, b) => Number(b.current) - Number(a.current));
  const gone = all.filter((b) => b.gone).length;
  const showMore = () => setLimit((l) => l + 100);
  return { r, limit, all, list, gone, showMore };
}
