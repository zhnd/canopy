// A worktree's files: the path list, one file, git status and a file's diff.

import type { Change } from "@/generated/Change";
import type { FileContent } from "@/generated/FileContent";
import type { FileDiff } from "@/generated/FileDiff";
import type { PathList } from "@/generated/PathList";

import { qs, request } from "./client";

export const filesApi = {
  paths: (wt: string, signal?: AbortSignal) => request<PathList>(`/paths?${qs({ wt })}`, { signal }),
  file: (wt: string, path: string, signal?: AbortSignal) =>
    request<FileContent>(`/file?${qs({ wt, path })}`, { signal }),
  changes: (wt: string, signal?: AbortSignal) => request<Change[]>(`/changes?${qs({ wt })}`, { signal }),
  diff: (wt: string, path: string, old_path: string | null, signal?: AbortSignal) =>
    request<FileDiff>(`/diff?${qs({ wt, path, old_path })}`, { signal }),
};
