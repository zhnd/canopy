export type LineBlameInfoProps = {
  wt: string;
  path: string;
  line: number;
  onOpenCommit: (sha: string) => void;
};
