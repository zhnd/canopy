import { useQuery } from "@tanstack/react-query";

import { api, keys } from "@/api";

import type { Props } from "./types";

export function useService({ wt, q, open }: Props) {
  const r = useQuery({
    queryKey: keys.tags(wt, q),
    queryFn: ({ signal }) => api.tags(wt, q, signal),
    enabled: open,
    staleTime: 60_000,
  });
  return { r };
}
