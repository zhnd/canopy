import type { CommitDetail } from "@/api";

export type Props = {
  c: CommitDetail;
  truncated: boolean;
  loadingPatch: boolean;
  /** Inline file table is shown only when the left changeset sidebar is collapsed. */
  showFiles?: boolean;
  onOpenCommit: (sha: string) => void;
  onFile: (path: string) => void;
  onOpenFile: (path: string) => void;
};
