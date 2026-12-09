// A worktree's files: the path list, one file, git status and a file's diff.

import type { Change } from "@/generated/Change";
import type { FileContent } from "@/generated/FileContent";
import type { FileDiff } from "@/generated/FileDiff";
import type { PathList } from "@/generated/PathList";

import { qs, request } from "./client";

export const filesApi = {
  paths: (worktree: string, signal?: AbortSignal) => request<PathList>(`/paths?${qs({ worktree })}`, { signal }),
  file: (worktree: string, path: string, signal?: AbortSignal) =>
    request<FileContent>(`/file?${qs({ worktree, path })}`, { signal }),
  changes: (worktree: string, signal?: AbortSignal) => request<Change[]>(`/changes?${qs({ worktree })}`, { signal }),
  diff: (worktree: string, path: string, old_path: string | null, signal?: AbortSignal) =>
    request<FileDiff>(`/diff?${qs({ worktree, path, old_path })}`, { signal }),
};
