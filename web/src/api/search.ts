// Content search.

import type { SearchResult } from "@/generated/SearchResult";

import { qs, request } from "./client";

/** Search toggles, as the query parameters `/api/search` takes. */
export type SearchOptions = {
  regex: boolean;
  case_sensitive: boolean;
  whole_word: boolean;
  /** Only files under this folder (root-relative); null = the whole worktree. */
  dir: string | null;
};

export const searchApi = {
  search: (worktree: string, q: string, o: SearchOptions, signal?: AbortSignal) =>
    request<SearchResult>(
      `/search?${qs({
        worktree,
        q,
        regex: String(o.regex),
        case_sensitive: String(o.case_sensitive),
        whole_word: String(o.whole_word),
        dir: o.dir,
      })}`,
      { signal },
    ),
};
