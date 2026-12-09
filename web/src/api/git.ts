// Git history (read-only), under /api/git.

import type { Blame } from "@/generated/Blame";
import type { BranchInfo } from "@/generated/BranchInfo";
import type { CommitDetail } from "@/generated/CommitDetail";
import type { CommitPatch } from "@/generated/CommitPatch";
import type { CommitSummary } from "@/generated/CommitSummary";
import type { Compare } from "@/generated/Compare";
import type { Contributor } from "@/generated/Contributor";
import type { FileContent } from "@/generated/FileContent";
import type { FileHistoryPage } from "@/generated/FileHistoryPage";
import type { Listing } from "@/generated/Listing";
import type { LogFilter } from "@/generated/LogFilter";
import type { LogPage } from "@/generated/LogPage";
import type { LogScope } from "@/generated/LogScope";
import type { RefLabel } from "@/generated/RefLabel";
import type { RepoInfo } from "@/generated/RepoInfo";
import type { StashInfo } from "@/generated/StashInfo";
import type { TagInfo } from "@/generated/TagInfo";

import { qs, request } from "./client";

export const gitApi = {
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
    request<CommitSummary[]>(`/git/line-history?${qs({ wt, path, start: String(start), end: String(end) })}`, {
      signal,
    }),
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
};
