import type { CommitDetail } from "@/api";

export type Props = {
  c: CommitDetail;
  truncated: boolean;
  loadingPatch: boolean;
  onOpenCommit: (sha: string) => void;
  onFile: (path: string) => void;
  onOpenFile: (path: string) => void;
};
