import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { api, keys } from "@/api";

import type { Props } from "./types";

export function useService({ worktree, open }: Props) {
  const [days, setDays] = useState<number | null>(90);
  const r = useQuery({
    queryKey: keys.contributors(worktree, days),
    queryFn: ({ signal }) => api.contributors(worktree, days, signal),
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const max = r.data?.[0]?.commits ?? 1;
  const [limit, setLimit] = useState(30);
  const showMore = () => setLimit((l) => l + 100);
  return { days, setDays, r, max, limit, showMore };
}
