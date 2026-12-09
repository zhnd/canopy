export type Props = {
  wt: string;
  value: string | null;
  suggestions: string[];
  onChange: (ref: string) => void;
};
