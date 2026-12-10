// A worktree's files: the path list, one file, git status and a file's diff.

import type { Change } from "@/generated/Change";
import type { FileContent } from "@/generated/FileContent";
import type { FileDiff } from "@/generated/FileDiff";
import type { PathList } from "@/generated/PathList";

import { qs, request, token } from "./client";

/** Where `rawUrl` reads a file from: the worktree, unless a revision or a blob id is given. */
export type RawSource = { version?: number; revision?: string; oid?: string };

export const filesApi = {
  paths: (worktree: string, signal?: AbortSignal) => request<PathList>(`/paths?${qs({ worktree })}`, { signal }),
  /**
   * A file's bytes as a URL, for `<img>` and the PDF viewer (they cannot send
   * headers, hence the token in the query). `version` changes the URL when
   * the file changed, so the browser loads it again. With `revision`, the
   * file as it was in that commit; with `oid`, that blob (`path` then only
   * gives the type): the sides of an image diff.
   */
  rawUrl: (worktree: string, path: string, { version, revision, oid }: RawSource = {}) =>
    `/api/raw?${qs({ worktree, path, revision, oid, v: version ? String(version) : null, token: token() })}`,
  file: (worktree: string, path: string, signal?: AbortSignal) =>
    request<FileContent>(`/file?${qs({ worktree, path })}`, { signal }),
  changes: (worktree: string, signal?: AbortSignal) => request<Change[]>(`/changes?${qs({ worktree })}`, { signal }),
  /** The working tree's file against HEAD, with the lines that changed. */
  diff: (worktree: string, path: string, old_path: string | null, signal?: AbortSignal) =>
    request<FileDiff>(`/diff?${qs({ worktree, path, old_path })}`, { signal }),
  /** The working tree's file against `old` (the file as it was reviewed; null: it did not exist). */
  diffAgainst: (worktree: string, path: string, old: string | null, signal?: AbortSignal) =>
    request<FileDiff>("/diff", { method: "POST", body: JSON.stringify({ worktree, path, old }), signal }),
};
