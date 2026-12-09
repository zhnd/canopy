import type { SearchResult } from "@/api";

export type FileHitProps = {
  file: SearchResult["files"][number];
  open: boolean;
  onToggle: (path: string) => void;
};
