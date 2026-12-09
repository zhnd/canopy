import type { RowActions } from "../../navigation";

/** What the repository view asks of the rest of the Git view. */
export type RepoActions = RowActions & {
  /** Show the commit graph filtered by a search ("branch:x", "@name"). */
  showInGraph: (query: string) => void;
  /** Use a ref as the compare base. */
  compareWith: (ref: string) => void;
};

export type Section = "local" | "remote" | "tags" | "stashes" | "people";
