/** Status letter and its colour for a changed file. */
export const FILE_STATUS: Record<string, [string, string]> = {
  A: ["A", "text-git-add"],
  M: ["M", "text-git-mod"],
  D: ["D", "text-git-del"],
  R: ["R", "text-git-mod"],
  C: ["C", "text-git-mod"],
  T: ["T", "text-git-mod"],
};

/** An all-zero object id: the file is missing on that side (or is the working tree). */
export const NULL_OID = /^0+$/;

/** Colours of author initials. */
export const AVATAR_HUES = ["#5b8def", "#7a6ff0", "#d0679d", "#e08a3c", "#3aa98b", "#4b9fc6"];

/** Height of one commit graph row. */
export const GRAPH_ROW_HEIGHT = 28;
/**
 * Columns of the commit graph: message, author, date, id. The date column's
 * width is `--graph-date-col`, set by the graph view from the time format
 * (date and time need more room than "3 天前").
 */
export const GRAPH_COLS = "grid-cols-[minmax(0,1fr)_9rem_var(--graph-date-col,7rem)_5.5rem]";
/** The date column's width for each time format. */
export const GRAPH_DATE_COL = { relative: "7rem", date: "7rem", datetime: "9.5rem" } as const;

/** One row of the repository side bar's ref lists. */
export const REPO_ROW =
  "flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] hover:bg-chrome-hover";
