// A worktree's files: the path list, one file, git status and a file's diff.

import type { Change } from "@/generated/Change";
import type { FileContent } from "@/generated/FileContent";
import type { FileDiff } from "@/generated/FileDiff";
import type { PathList } from "@/generated/PathList";
import type { SinceReview } from "@/generated/SinceReview";

import { call, schemeUrl } from "./client";

/** Where `rawUrl` reads a file from: the worktree, unless a revision or a blob id is given. */
export type RawSource = { version?: number; revision?: string; oid?: string };

export const filesApi = {
  /** The path list; `null` when it is still version `known`, the one the caller has. */
  paths: (worktree: string, known: number | null = null) => call<PathList | null>("paths", { worktree, known }),
  /**
   * A file's bytes as a URL, for `<img>` and the PDF viewer. `version`
   * changes the URL when the file changed, so the webview loads it again.
   * With `revision`, the file as it was in that commit; with `oid`, that blob
   * (`path` then only gives the type): the sides of an image diff.
   */
  rawUrl: (worktree: string, path: string, { version, revision, oid }: RawSource = {}) =>
    schemeUrl("raw", { worktree, path, revision, oid, v: version ? String(version) : null }),
  file: (worktree: string, path: string) => call<FileContent>("file", { worktree, path }),
  /** Save a file's text from the editor; with `expected`, only if the file still reads so (else `file_changed`). */
  writeFile: (worktree: string, path: string, content: string, expected: string | null) =>
    call<void>("write_file", { worktree, path, content, expected }),
  /** The file tree's changes: an empty file, a folder, a rename or move, the trash. */
  createFile: (worktree: string, path: string) => call<void>("create_file", { worktree, path }),
  createDir: (worktree: string, path: string) => call<void>("create_dir", { worktree, path }),
  renamePath: (worktree: string, from: string, to: string) => call<void>("rename_path", { worktree, from, to }),
  trashPaths: (worktree: string, paths: string[]) => call<void>("trash_paths", { worktree, paths }),
  changes: (worktree: string) => call<Change[]>("changes", { worktree }),
  /** The working tree's file against HEAD, with the lines that changed. */
  diff: (worktree: string, path: string, old_path: string | null) =>
    call<FileDiff>("diff", { worktree, path, old_path }),
};

/**
 * What a file read when it was marked reviewed, kept by the app (in its data
 * folder, never in the repository), so a later change by the agent can be
 * reviewed on its own.
 */
export const reviewApi = {
  /** Keep the file's text as reviewed; null: the file does not exist. */
  saveSnapshot: (worktree: string, path: string, content: string | null) =>
    call<void>("snapshot_save", { worktree, path, content }),
  dropSnapshot: (worktree: string, path: string) => call<void>("snapshot_drop", { worktree, path }),
  /** Forget every snapshot of a worktree. */
  dropSnapshots: (worktree: string) => call<void>("snapshot_drop_worktree", { worktree }),
  /** The file now against how it read when reviewed; null when no snapshot was kept. */
  diffSinceReview: (worktree: string, path: string) =>
    call<SinceReview | null>("diff_since_review", { worktree, path }),
  /** Which of the reviewed `paths` read otherwise than when they were reviewed. */
  snapshotsChanged: (worktree: string, paths: string[]) => call<string[]>("snapshots_changed", { worktree, paths }),
};
