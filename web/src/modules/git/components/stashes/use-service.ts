import { useQuery } from "@tanstack/react-query";

import { api, keys } from "@/api";

import type { Props } from "./types";

export function useService({ wt }: Props) {
  const r = useQuery({
    queryKey: keys.stashes(wt),
    queryFn: ({ signal }) => api.stashes(wt, signal),
    staleTime: 30_000,
  });
  return { r };
}
