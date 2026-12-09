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
  const { wt, commit, cpath, rev, compare, committedOnly, open, onOpenChange } = useService();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[88vh] w-[min(1440px,94vw)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">{commit ? "提交详情" : rev ? "历史版本" : "对比文件"}</DialogTitle>
        {!wt ? null : commit && cpath ? (
          <CommitFileDiff key={`${wt}:${commit}:${cpath}`} wt={wt} sha={commit} path={cpath} />
        ) : commit ? (
          <CommitView key={`${wt}:${commit}`} wt={wt} sha={commit} focusPath={cpath} />
        ) : rev && cpath ? (
          <RevisionView key={`${wt}:rev:${rev}:${cpath}`} wt={wt} rev={rev} path={cpath} />
        ) : compare && cpath ? (
          <CompareFileDiff
            key={`${wt}:cmp:${compare}:${committedOnly}:${cpath}`}
            wt={wt}
            base={compare}
            committedOnly={committedOnly}
            path={cpath}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
