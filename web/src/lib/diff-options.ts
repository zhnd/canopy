import { type FileContents, type FileDiffMetadata, type LineDiffTypes, parseDiffFromFile } from "@pierre/diffs";

/**
 * How diffs are computed and drawn: the settings' diff options. The browser
 * computes the working tree's and compared files' diffs itself
 * (`parseDiffFromFile`); a commit's patch comes from git, so the server is
 * asked for the same (`ignore_whitespace`, `context`).
 */
export type DiffOptions = {
  /**
   * Lines that differ only in whitespace (indentation, trailing, runs inside the
   * line) count as unchanged: git's `-w`, for the commit patch and the browser's diffs alike.
   */
  diffIgnoreWhitespace: boolean;
  /** Unchanged lines shown around each change; the rest folds behind "N 行未修改". */
  diffContext: number;
  /** Highlight of what changed inside a changed line. */
  diffInline: "word" | "char" | "none";
  /** How changed lines are marked beside the code: coloured bars, or + and - signs (classic). */
  diffIndicators: "bars" | "classic";
  /** The colours of additions and deletions: green and red, or blue and orange (easier to tell apart for red-green colour blindness). */
  diffColors: "green-red" | "blue-orange";
  /** How strongly changed lines are tinted. */
  diffIntensity: "soft" | "normal" | "strong";
};

export const DIFF_DEFAULTS: DiffOptions = {
  diffIgnoreWhitespace: false,
  diffContext: 3,
  diffInline: "word",
  diffIndicators: "bars",
  diffColors: "green-red",
  diffIntensity: "normal",
};

/**
 * Colours and tint live in CSS (globals.css) under data attributes on <html>,
 * so every code view, the file lists and the commit graph change together.
 * The defaults set no attribute.
 */
export function applyDiffLook({ diffColors, diffIntensity }: Pick<DiffOptions, "diffColors" | "diffIntensity">) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  setAttribute(root, "data-diff-colors", diffColors === DIFF_DEFAULTS.diffColors ? null : diffColors);
  setAttribute(root, "data-diff-intensity", diffIntensity === DIFF_DEFAULTS.diffIntensity ? null : diffIntensity);
}

function setAttribute(el: HTMLElement, name: string, value: string | null) {
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, value);
}

/** Context sizes offered (git's default is 3). */
export const DIFF_CONTEXTS = [3, 5, 10, 25] as const;

/**
 * The options that change a diff's content, as a short string: the commit
 * patch's query key, and the highlight workers' cache keys.
 */
export function diffSignature({
  diffIgnoreWhitespace,
  diffContext,
}: Pick<DiffOptions, "diffIgnoreWhitespace" | "diffContext">) {
  return `${diffIgnoreWhitespace ? "w" : ""}u${diffContext}`;
}

/**
 * A CodeView item version for a diff: CodeView keeps an item it already shows
 * until its `version` changes, so a diff recomputed with other options must
 * carry another version. `base` is the data's version (its update time, or 0).
 */
export function diffVersion(
  base: number,
  { diffIgnoreWhitespace, diffContext }: Pick<DiffOptions, "diffIgnoreWhitespace" | "diffContext">,
) {
  const context = Math.max(0, (DIFF_CONTEXTS as readonly number[]).indexOf(diffContext));
  return base * 16 + (diffIgnoreWhitespace ? 1 : 0) + context * 2;
}

/**
 * The inline highlight as @pierre/diffs' `lineDiffType`. It is a setting of
 * the highlight worker pool, which renders every diff (a code view's own
 * option is not used then): `HighlightProvider` applies it. "按词" is the
 * pool's own default, `word-alt`.
 */
export function lineDiffType(inline: DiffOptions["diffInline"]): LineDiffTypes {
  return inline === "word" ? "word-alt" : inline;
}

/** Whitespace inside lines; line breaks stay, so line numbers do not move. */
const INLINE_WHITESPACE = /[^\S\n]+/g;

/** Lines with their newlines, split as @pierre/diffs splits a whole file. */
function splitLines(contents: string) {
  if (contents === "") return [];
  const lines = contents.split(/(?<=\n)/);
  return lines;
}

/**
 * Diff two whole files with the diff settings. Ignoring whitespace follows
 * git's `-w`, which the commit patch uses: the diff is computed on the files
 * with all whitespace inside lines removed, so only lines that differ in
 * something else are changes; then the files' real lines replace the
 * stripped ones, which keeps indentation and spacing on screen. Line counts
 * are the same either way, so the hunks' line indexes still hold.
 */
export function diffFiles(
  oldFile: FileContents,
  newFile: FileContents,
  { diffIgnoreWhitespace, diffContext }: Pick<DiffOptions, "diffIgnoreWhitespace" | "diffContext">,
): FileDiffMetadata {
  if (!diffIgnoreWhitespace) return parseDiffFromFile(oldFile, newFile, { context: diffContext });
  // a side of nothing but spaces would strip to no lines at all: leave it as it is
  const strip = (f: FileContents) => {
    const contents = f.contents.replace(INLINE_WHITESPACE, "");
    return contents === "" && f.contents !== "" ? f : { ...f, contents };
  };
  const diff = parseDiffFromFile(strip(oldFile), strip(newFile), { context: diffContext });
  diff.deletionLines = splitLines(oldFile.contents);
  diff.additionLines = splitLines(newFile.contents);
  diff.deletionCharacterCount = oldFile.contents.length;
  diff.additionCharacterCount = newFile.contents.length;
  return diff;
}
