// Git history (read-only), under /api/git.

import type { Blame } from "@/generated/Blame";
import type { BranchInfo } from "@/generated/BranchInfo";
import type { CommitDetail } from "@/generated/CommitDetail";
import type { CommitPatch } from "@/generated/CommitPatch";
import type { CommitSummary } from "@/generated/CommitSummary";
import type { Compare } from "@/generated/Compare";
import type { Contributor } from "@/generated/Contributor";
import type { FileContent } from "@/generated/FileContent";
import type { FileDiff } from "@/generated/FileDiff";
import type { FileHistoryPage } from "@/generated/FileHistoryPage";
import type { ForkPoint } from "@/generated/ForkPoint";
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
  log: (
    worktree: string,
    scope: LogScope,
    skip: number,
    { first_parent, ...filter }: LogFilter,
    signal?: AbortSignal,
  ) =>
    request<LogPage>(
      `/git/log?${qs({ worktree, scope, skip: String(skip), limit: "300", ...filter, first_parent: first_parent ? "true" : null })}`,
      { signal },
    ),
  compare: (worktree: string, base: string, withUncommitted: boolean, signal?: AbortSignal) =>
    request<Compare>(`/git/compare?${qs({ worktree, base, with_uncommitted: String(withUncommitted) })}`, { signal }),
  /** Where HEAD forked from `base`, and the ids of its own commits since. */
  forkPoint: (worktree: string, base: string, signal?: AbortSignal) =>
    request<ForkPoint>(`/git/fork-point?${qs({ worktree, base })}`, { signal }),
  refs: (worktree: string, q: string, signal?: AbortSignal) =>
    request<RefLabel[]>(`/git/refs?${qs({ worktree, q })}`, { signal }),
  repo: (worktree: string, signal?: AbortSignal) => request<RepoInfo>(`/git/repo?${qs({ worktree })}`, { signal }),
  branches: (worktree: string, signal?: AbortSignal) =>
    request<BranchInfo[]>(`/git/branches?${qs({ worktree })}`, { signal }),
  remoteBranches: (worktree: string, q: string, signal?: AbortSignal) =>
    request<Listing<BranchInfo>>(`/git/remote-branches?${qs({ worktree, q })}`, { signal }),
  tags: (worktree: string, q: string, signal?: AbortSignal) =>
    request<Listing<TagInfo>>(`/git/tags?${qs({ worktree, q })}`, { signal }),
  stashes: (worktree: string, signal?: AbortSignal) =>
    request<StashInfo[]>(`/git/stashes?${qs({ worktree })}`, { signal }),
  contributors: (worktree: string, days: number | null, signal?: AbortSignal) =>
    request<Contributor[]>(`/git/contributors?${qs({ worktree, days: days ? String(days) : null })}`, { signal }),
  lineHistory: (worktree: string, path: string, start: number, end: number, signal?: AbortSignal) =>
    request<CommitSummary[]>(`/git/line-history?${qs({ worktree, path, start: String(start), end: String(end) })}`, {
      signal,
    }),
  /** File content at a revision; null when the file did not exist there. */
  show: (worktree: string, revision: string, path: string, signal?: AbortSignal) =>
    request<FileContent | null>(`/git/show?${qs({ worktree, revision, path })}`, { signal }),
  commit: (worktree: string, sha: string, signal?: AbortSignal) =>
    request<CommitDetail>(`/git/commit?${qs({ worktree, sha })}`, { signal }),
  /** A commit's patch; `ignoreWhitespace` and `context` are the diff settings (git's `-w`, `-U`). */
  patch: (
    worktree: string,
    sha: string,
    { ignoreWhitespace, context }: { ignoreWhitespace: boolean; context: number },
    signal?: AbortSignal,
  ) =>
    request<CommitPatch>(
      `/git/patch?${qs({ worktree, sha, ignore_whitespace: String(ignoreWhitespace), context: String(context) })}`,
      { signal },
    ),
  fileHistory: (worktree: string, path: string, skip: number, signal?: AbortSignal) =>
    request<FileHistoryPage>(`/git/file-history?${qs({ worktree, path, skip: String(skip), limit: "200" })}`, {
      signal,
    }),
  blob: (worktree: string, oid: string, signal?: AbortSignal) =>
    request<FileContent>(`/git/blob?${qs({ worktree, oid })}`, { signal }),
  /**
   * A file's diff between two blobs: a side is a blob id, `"worktree"` (the
   * working tree's file, new side only) or null (the file does not exist there).
   */
  blobDiff: (
    worktree: string,
    path: string,
    old_path: string | null,
    sides: { old: string | null; new: string | null },
    signal?: AbortSignal,
  ) => request<FileDiff>(`/git/blob-diff?${qs({ worktree, path, old_path, ...sides })}`, { signal }),
  blame: (worktree: string, path: string, signal?: AbortSignal) =>
    request<Blame>(`/git/blame?${qs({ worktree, path })}`, { signal }),
};
