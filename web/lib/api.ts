// Typed client for the Canopy Rust API. Mirrors canopy-core's serde types.

export type Project = { id: string; name: string; path: string; added_at: number };

export type Worktree = {
  path: string;
  head: string | null;
  branch: string | null;
  is_main: boolean;
  bare: boolean;
  detached: boolean;
  locked: boolean;
  prunable: boolean;
};

/** Files as `a/b.rs`, empty dirs as `a/empty/`; already in @pierre/trees order. */
export type PathList = { paths: string[]; truncated: boolean };

export type FileContent =
  | { kind: "text"; size: number; content: string }
  | { kind: "binary"; size: number }
  | { kind: "too_large"; size: number; limit: number };

export type ChangeKind =
  | "added"
  | "modified"
  | "deleted"
  | "renamed"
  | "copied"
  | "type_changed"
  | "untracked"
  | "conflicted";

export type Change = {
  path: string;
  old_path: string | null;
  kind: ChangeKind;
  staged: boolean;
  unstaged: boolean;
};

export type FileDiff = {
  path: string;
  old_path: string | null;
  /** null = absent on that side (added / deleted). */
  old: FileContent | null;
  new: FileContent | null;
};

export type SearchOptions = {
  regex: boolean;
  case_sensitive: boolean;
  whole_word: boolean;
  /** Limit to a root-relative folder ("Find in Folder"); null = whole worktree. */
  dir: string | null;
};

export type SearchResult = {
  files: { path: string; matches: { line: number; text: string; ranges: [number, number][] }[] }[];
  total_matches: number;
  truncated: boolean;
  elapsed_ms: number;
};

// ---- history (GitLens-style, read-only) --------------------------------

export type RefKind = "head" | "branch" | "remote" | "tag" | "detached_head";
export type RefLabel = { name: string; kind: RefKind };

export type CommitSummary = {
  sha: string;
  parents: string[];
  author: string;
  email: string;
  /** Unix seconds (author date). */
  time: number;
  subject: string;
  refs: RefLabel[];
};

export type LogScope = "current" | "local" | "all";
export type LogPage = { commits: CommitSummary[]; more: boolean; upstream: string | null };

export type CommitFile = {
  path: string;
  old_path: string | null;
  status: string;
  additions: number | null;
  deletions: number | null;
  binary: boolean;
  /** Blob ids before / after; all zeros when that side does not exist. */
  old_oid: string;
  new_oid: string;
};

export type CommitDetail = CommitSummary & {
  committer: string;
  committer_email: string;
  commit_time: number;
  message: string;
  base: string | null;
  files: CommitFile[];
};

export type LogFilter = { grep?: string; author?: string; path?: string; sha?: string; branch?: string };

export type BranchInfo = {
  name: string;
  sha: string;
  upstream: string | null;
  ahead: number;
  behind: number;
  /** Upstream deleted on the remote. */
  gone: boolean;
  time: number;
  subject: string;
  author: string;
  current: boolean;
  /** Checked out in this worktree path. */
  worktree: string | null;
};
export type TagInfo = { name: string; sha: string; time: number; subject: string; annotated: boolean };
export type StashInfo = { name: string; sha: string; message: string; time: number };
export type Contributor = { name: string; email: string; commits: number; first: number; last: number };
export type Listing<T> = { items: T[]; total: number };

export type Compare = {
  base: string;
  merge_base: string;
  ahead: number;
  behind: number;
  commits: CommitSummary[];
  commits_truncated: boolean;
  /** With include_worktree, a new_oid of zeros means "read the working-tree file". */
  files: CommitFile[];
  include_worktree: boolean;
};

export type UpstreamStatus = { upstream: string; ahead: number; behind: number };
export type RepoInfo = { web: string | null; default_base: string | null; upstream: UpstreamStatus | null };

export type CommitPatch = { patch: string; truncated: boolean };

export type FileHistoryEntry = CommitSummary & { path: string; status: string };
export type FileHistoryPage = { entries: FileHistoryEntry[]; more: boolean };

export type BlameCommit = { author: string; time: number; summary: string; uncommitted: boolean };
export type Blame = {
  commits: Record<string, BlameCommit>;
  /** [start line (1-based), count, sha] */
  ranges: [number, number, string][];
};

export type ChangeEvent = {
  scope: "files" | "git" | "resync";
  /** null = unknown / too many: refetch everything. */
  paths: string[] | null;
};

// ---- token (only when the server runs with --token) --------------------

const TOKEN_KEY = "canopy.token";

function token(): string | null {
  if (typeof window === "undefined") return null;
  // First visit via the printed URL: move ?token= into storage and clean the URL.
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get("token");
  if (fromUrl) {
    localStorage.setItem(TOKEN_KEY, fromUrl);
    url.searchParams.delete("token");
    window.history.replaceState(null, "", url);
  }
  return localStorage.getItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** `signal` comes from TanStack Query: leaving a view aborts its requests, so
 * nothing slow keeps one of the browser's 6 connections to this host busy. */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const t = token();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(t ? { authorization: `Bearer ${t}` } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      msg = (await res.json()).error ?? msg;
    } catch {}
    throw new ApiError(res.status, msg);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const qs = (params: Record<string, string | null | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null) s.set(k, v);
  return s.toString();
};

export const api = {
  projects: (signal?: AbortSignal) => request<Project[]>("/projects", { signal }),
  addProject: (path: string) =>
    request<Project>("/projects", { method: "POST", body: JSON.stringify({ path }) }),
  removeProject: (id: string) => request<void>(`/projects/${id}`, { method: "DELETE" }),
  /** Opens the OS folder dialog on the server's machine; `path: null` = cancelled. */
  pickFolder: () => request<{ path: string | null }>("/pick-folder", { method: "POST" }),
  worktrees: (projectId: string, signal?: AbortSignal) =>
    request<Worktree[]>(`/projects/${projectId}/worktrees`, { signal }),
  paths: (wt: string, signal?: AbortSignal) => request<PathList>(`/paths?${qs({ wt })}`, { signal }),
  file: (wt: string, path: string, signal?: AbortSignal) =>
    request<FileContent>(`/file?${qs({ wt, path })}`, { signal }),
  changes: (wt: string, signal?: AbortSignal) => request<Change[]>(`/changes?${qs({ wt })}`, { signal }),
  diff: (wt: string, path: string, old_path: string | null, signal?: AbortSignal) =>
    request<FileDiff>(`/diff?${qs({ wt, path, old_path })}`, { signal }),
  search: (wt: string, q: string, o: SearchOptions, signal?: AbortSignal) =>
    request<SearchResult>(
      `/search?${qs({
        wt,
        q,
        regex: String(o.regex),
        case_sensitive: String(o.case_sensitive),
        whole_word: String(o.whole_word),
        dir: o.dir,
      })}`,
      { signal },
    ),
  log: (wt: string, scope: LogScope, skip: number, filter: LogFilter, signal?: AbortSignal) =>
    request<LogPage>(`/git/log?${qs({ wt, scope, skip: String(skip), limit: "300", ...filter })}`, { signal }),
  compare: (wt: string, base: string, worktree: boolean, signal?: AbortSignal) =>
    request<Compare>(`/git/compare?${qs({ wt, base, worktree: String(worktree) })}`, { signal }),
  refs: (wt: string, q: string, signal?: AbortSignal) => request<RefLabel[]>(`/git/refs?${qs({ wt, q })}`, { signal }),
  repo: (wt: string, signal?: AbortSignal) => request<RepoInfo>(`/git/repo?${qs({ wt })}`, { signal }),
  branches: (wt: string, signal?: AbortSignal) => request<BranchInfo[]>(`/git/branches?${qs({ wt })}`, { signal }),
  remoteBranches: (wt: string, q: string, signal?: AbortSignal) =>
    request<Listing<BranchInfo>>(`/git/remote-branches?${qs({ wt, q })}`, { signal }),
  tags: (wt: string, q: string, signal?: AbortSignal) =>
    request<Listing<TagInfo>>(`/git/tags?${qs({ wt, q })}`, { signal }),
  stashes: (wt: string, signal?: AbortSignal) => request<StashInfo[]>(`/git/stashes?${qs({ wt })}`, { signal }),
  contributors: (wt: string, days: number | null, signal?: AbortSignal) =>
    request<Contributor[]>(`/git/contributors?${qs({ wt, days: days ? String(days) : null })}`, { signal }),
  lineHistory: (wt: string, path: string, start: number, end: number, signal?: AbortSignal) =>
    request<CommitSummary[]>(`/git/line-history?${qs({ wt, path, start: String(start), end: String(end) })}`, { signal }),
  /** File content at a revision; null when the file did not exist there. */
  show: (wt: string, rev: string, path: string, signal?: AbortSignal) =>
    request<FileContent | null>(`/git/show?${qs({ wt, rev, path })}`, { signal }),
  commit: (wt: string, sha: string, signal?: AbortSignal) =>
    request<CommitDetail>(`/git/commit?${qs({ wt, sha })}`, { signal }),
  patch: (wt: string, sha: string, signal?: AbortSignal) =>
    request<CommitPatch>(`/git/patch?${qs({ wt, sha })}`, { signal }),
  fileHistory: (wt: string, path: string, skip: number, signal?: AbortSignal) =>
    request<FileHistoryPage>(`/git/file-history?${qs({ wt, path, skip: String(skip), limit: "200" })}`, { signal }),
  blob: (wt: string, oid: string, signal?: AbortSignal) =>
    request<FileContent>(`/git/blob?${qs({ wt, oid })}`, { signal }),
  blame: (wt: string, path: string, signal?: AbortSignal) =>
    request<Blame>(`/git/blame?${qs({ wt, path })}`, { signal }),
  /** Select the file in Finder / the OS file manager (local server only). */
  reveal: (wt: string, path: string) =>
    request<void>("/reveal", { method: "POST", body: JSON.stringify({ wt, path }) }),
  eventsUrl: (wt: string) => `/api/events?${qs({ wt, token: token() })}`,
};

// ---- query keys: one place, so SSE invalidation stays in sync ----------

export const keys = {
  projects: ["projects"] as const,
  worktrees: (projectId: string) => ["worktrees", projectId] as const,
  paths: (wt: string) => ["paths", wt] as const,
  file: (wt: string, path: string) => ["file", wt, path] as const,
  changes: (wt: string) => ["changes", wt] as const,
  diff: (wt: string, path: string) => ["diff", wt, path] as const,
  search: (wt: string, q: string, o: SearchOptions) => ["search", wt, q, o] as const,
  log: (wt: string, scope: LogScope, filter: LogFilter = {}) => ["log", wt, scope, filter] as const,
  compare: (wt: string, base: string, worktree: boolean) => ["compare", wt, base, worktree] as const,
  refs: (wt: string, q: string) => ["refs", wt, q] as const,
  repo: (wt: string) => ["repo", wt] as const,
  lineHistory: (wt: string, path: string, start: number, end: number) => ["lineHistory", wt, path, start, end] as const,
  branches: (wt: string) => ["branches", wt] as const,
  remoteBranches: (wt: string, q: string) => ["remoteBranches", wt, q] as const,
  tags: (wt: string, q: string) => ["tags", wt, q] as const,
  stashes: (wt: string) => ["stashes", wt] as const,
  contributors: (wt: string, days: number | null) => ["contributors", wt, days] as const,
  show: (wt: string, rev: string, path: string) => ["show", wt, rev, path] as const,
  commit: (wt: string, sha: string) => ["commit", wt, sha] as const,
  patch: (wt: string, sha: string) => ["patch", wt, sha] as const,
  fileHistory: (wt: string, path: string) => ["fileHistory", wt, path] as const,
  blame: (wt: string, path: string) => ["blame", wt, path] as const,
};
