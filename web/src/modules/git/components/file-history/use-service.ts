import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { api, type FileHistoryEntry, keys } from "@/api";

import type { Props } from "./types";

export function useService({ wt, path, range }: Props) {
  const fileQ = useInfiniteQuery({
    queryKey: keys.fileHistory(wt, path),
    queryFn: ({ pageParam, signal }) => api.fileHistory(wt, path, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.more ? all.reduce((n, p) => n + p.entries.length, 0) : undefined),
    enabled: !range,
  });
  const lineQ = useQuery({
    queryKey: keys.lineHistory(wt, path, range?.start ?? 0, range?.end ?? 0),
    queryFn: ({ signal }) => api.lineHistory(wt, path, range!.start, range!.end, signal),
    enabled: !!range,
  });
  const entries: FileHistoryEntry[] = range
    ? (lineQ.data ?? []).map((c) => ({ ...c, path, status: "M" }))
    : (fileQ.data?.pages.flatMap((p) => p.entries) ?? []);
  const loaded = range ? !!lineQ.data : !!fileQ.data;
  const error = range ? lineQ.error : fileQ.error;
  const name = path.split("/").pop();
  // older commits load as the list nears its end, like the commit graph
  const onEndReached = () => !range && fileQ.hasNextPage && !fileQ.isFetchingNextPage && fileQ.fetchNextPage();
  const loadingMore = !range && fileQ.isFetchingNextPage;
  return { entries, loaded, error, name, onEndReached, loadingMore };
}
