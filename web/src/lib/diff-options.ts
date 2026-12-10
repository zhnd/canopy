import { type FileContents, type FileDiffMetadata, type LineDiffTypes, processFile } from "@pierre/diffs";

import type { LineChanges } from "@/api";

/**
 * How diffs are computed and drawn: the settings' diff options. The server
 * finds which lines changed in a file (git's diff, with and without
 * whitespace) and the browser builds the hunks with the context set here
 * (`diffFiles`); a commit's whole patch comes from git, so the server is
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

const NO_NEWLINE = "\\ No newline at end of file\n";

/**
 * A file's diff from the server's change blocks (`changes`, see
 * `LineChanges`) with the diff settings: blocks closer than twice the
 * context join into one hunk, as git's do. Ignoring whitespace uses the
 * blocks found with whitespace removed; the files' real lines are shown
 * either way. The blocks become a unified patch, which @pierre/diffs reads
 * together with the two whole files (`processFile`), so the unchanged lines
 * between hunks can be unfolded.
 */
export function diffFiles(
  oldFile: FileContents,
  newFile: FileContents,
  changes: LineChanges,
  { diffIgnoreWhitespace, diffContext }: Pick<DiffOptions, "diffIgnoreWhitespace" | "diffContext">,
): FileDiffMetadata {
  const blocks = (diffIgnoreWhitespace ? changes.ignoring_whitespace : null) ?? changes.exact;
  const oldLines = splitLines(oldFile.contents);
  const newLines = splitLines(newFile.contents);
  const out: string[] = ["--- file\n+++ file\n"];
  // a hunk's line; a file's last line without its newline gets git's marker
  const line = (prefix: string, lines: string[], i: number) => {
    const text = lines[i];
    out.push(prefix, text, text.endsWith("\n") ? "" : `\n${NO_NEWLINE}`);
  };
  for (let first = 0; first < blocks.length; ) {
    let last = first;
    while (last + 1 < blocks.length && blocks[last + 1][0] - blocks[last][1] <= 2 * diffContext) last++;
    const o0 = Math.max(0, blocks[first][0] - diffContext);
    const o1 = Math.min(oldLines.length, blocks[last][1] + diffContext);
    const n0 = blocks[first][2] - (blocks[first][0] - o0);
    const n1 = blocks[last][3] + (o1 - blocks[last][1]);
    // a side with no lines starts at the line before it (the unified format's rule)
    const start = (from: number, to: number) => `${to > from ? from + 1 : from},${to - from}`;
    out.push(`@@ -${start(o0, o1)} +${start(n0, n1)} @@\n`);
    let at = o0;
    for (let k = first; k <= last; k++) {
      const [b0, b1, c0, c1] = blocks[k];
      for (; at < b0; at++) line(" ", oldLines, at);
      for (let i = b0; i < b1; i++) line("-", oldLines, i);
      for (let i = c0; i < c1; i++) line("+", newLines, i);
      at = b1;
    }
    for (; at < o1; at++) line(" ", oldLines, at);
    first = last + 1;
  }
  const diff = processFile(out.join(""), {
    oldFile,
    newFile,
    cacheKey:
      oldFile.cacheKey != null && newFile.cacheKey != null
        ? JSON.stringify(["diff", oldFile.cacheKey, newFile.cacheKey])
        : undefined,
    throwOnError: true,
  });
  if (!diff) throw new Error("diffFiles: the patch has no file");
  diff.name = newFile.name;
  if (oldFile.name !== newFile.name) {
    diff.prevName = oldFile.name;
    diff.type = diff.hunks.length > 0 ? "rename-changed" : "rename-pure";
  }
  return diff;
}

/** Lines with their newlines, split as @pierre/diffs splits a whole file. */
function splitLines(contents: string) {
  return contents === "" ? [] : contents.split(/(?<=\n)/);
}
