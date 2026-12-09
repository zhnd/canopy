export type Props = {
  wt: string;
  dir: string;
  label: string;
  current: string;
  last: boolean;
  onReveal: (dir: string) => void;
  onOpen: (path: string) => void;
};
