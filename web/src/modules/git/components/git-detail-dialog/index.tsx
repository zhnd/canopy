"use client";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import { CommitFileDiff } from "../commit-file-diff";
import { CommitView } from "../commit-view";
import { CompareFileDiff } from "../compare-file-diff";
import { RevisionView } from "../revision-view";
import { useService } from "./use-service";

/**
 * Git details over whatever view is open: a commit, a file of a commit, a
 * file at a revision, a compared file. They are in the URL, so browser back
 * closes the dialog and the list underneath keeps its place.
 */
export function GitDetailDialog() {
  const { worktree, commit, detailPath, revision, compare, committedOnly, open, onOpenChange } = useService();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[88vh] w-[min(1440px,94vw)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
        aria-describedby={undefined}
        // keep focus on the dialog itself so the first toolbar button's tooltip does not pop on open
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogTitle className="sr-only">{commit ? "提交详情" : revision ? "历史版本" : "对比文件"}</DialogTitle>
        {!worktree ? null : commit && detailPath ? (
          <CommitFileDiff
            key={`${worktree}:${commit}:${detailPath}`}
            worktree={worktree}
            sha={commit}
            path={detailPath}
          />
        ) : commit ? (
          <CommitView key={`${worktree}:${commit}`} worktree={worktree} sha={commit} focusPath={detailPath} />
        ) : revision && detailPath ? (
          <RevisionView
            key={`${worktree}:revision:${revision}:${detailPath}`}
            worktree={worktree}
            revision={revision}
            path={detailPath}
          />
        ) : compare && detailPath ? (
          <CompareFileDiff
            key={`${worktree}:compare:${compare}:${committedOnly}:${detailPath}`}
            worktree={worktree}
            base={compare}
            committedOnly={committedOnly}
            path={detailPath}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
