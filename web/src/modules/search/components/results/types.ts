import type { SearchResult } from "@/api";

export type ResultsProps = {
  data: SearchResult;
  stale: boolean;
  onOpen: (path: string, line: number) => void;
};

export type ResultRow =
  | { kind: "file"; key: string; file: SearchResult["files"][number]; open: boolean }
  | { kind: "match"; key: string; path: string; match: SearchResult["files"][number]["matches"][number] };
