import type { SelectedLineRange } from "@pierre/diffs";

import type { alignment, Ruler } from "../../fluid";

type Segments = ReturnType<typeof alignment>;
type Side = "old" | "new";

/**
 * The aligned coordinate in pixels, at each segment boundary: the aligned
 * line position `v`, its pixel `a`, and each column's pixel there. A stretch
 * is as tall as the taller column's pixels for it (lines wrap, and folded
 * lines take only their fold bar), so scrolling it moves the faster column a
 * pixel per pixel, and the other one keeps pace or waits.
 */
export type Table = { v: Float64Array; a: Float64Array; old: Float64Array; new: Float64Array };

/** What scrolling needs to know about the two columns at a moment. */
export type Frame = {
  height: number;
  /** Space below the last line, in pixels. */
  bottom: number;
  table: Table;
};

/** The line position of boundary `k` on one side: the start, then each segment's end. */
const boundaryLine = (segments: Segments, k: number, side: Side) =>
  k === 0 ? 0 : side === "old" ? segments[k - 1].o1 : segments[k - 1].n1;

/** The aligned pixels, from the columns' pixels: each stretch as tall as its taller column. */
function align(t: Table) {
  t.a[0] = t.new[0];
  for (let k = 1; k < t.a.length; k++)
    t.a[k] = t.a[k - 1] + Math.max(t.old[k] - t.old[k - 1], t.new[k] - t.new[k - 1], 0);
}

/**
 * The pixel table of the columns as they are laid out now: every boundary,
 * measured together (`Ruler.lineTops`); when only rows near the view changed
 * height, `refreshTable` measures those again.
 */
export function pixelTable(segments: Segments, rulers: Record<Side, Ruler>): Table {
  const n = segments.length;
  const t: Table = {
    v: new Float64Array(n + 1),
    a: new Float64Array(n + 1),
    old: new Float64Array(n + 1),
    new: new Float64Array(n + 1),
  };
  const lines = { old: new Float64Array(n + 1), new: new Float64Array(n + 1) };
  for (let k = 0; k <= n; k++) {
    t.v[k] = k === 0 ? 0 : segments[k - 1].v1;
    lines.old[k] = boundaryLine(segments, k, "old");
    lines.new[k] = boundaryLine(segments, k, "new");
  }
  t.old.set(rulers.old.lineTops(lines.old));
  t.new.set(rulers.new.lineTops(lines.new));
  align(t);
  return t;
}

/**
 * The pixel table again after rows changed height near the view: rows drawn
 * as the reader scrolls (wrapped lines replace their estimated height), a
 * comment thread opening or growing, a fold unfolded on screen. Boundaries
 * inside each column's `window` (pixels, as laid out before) and the first
 * one after it are measured again; those above it stay, those below it move
 * by as much as that first one did. Measuring every boundary on every such
 * change made scrolling a long wrapped diff take seconds per frame.
 */
export function refreshTable(
  prev: Table,
  segments: Segments,
  rulers: Record<Side, Ruler>,
  windows: Record<Side, [number, number]>,
): Table {
  const t: Table = { v: prev.v, a: new Float64Array(prev.a.length), old: prev.old.slice(), new: prev.new.slice() };
  const last = t.a.length - 1;
  for (const side of ["old", "new"] as const) {
    const col = t[side];
    const [from, to] = windows[side];
    let k = Math.max(0, below(prev[side], from));
    let delta = 0;
    for (; k <= last; k++) {
      const was = col[k];
      col[k] = rulers[side].lineTop(boundaryLine(segments, k, side));
      delta = col[k] - was;
      if (was > to) break;
    }
    for (k++; k <= last; k++) col[k] += delta;
  }
  align(t);
  return t;
}

/** The last boundary at or before `x` in a sorted array. */
function below(xs: Float64Array, x: number) {
  let lo = 0;
  let hi = xs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * A pixel of the aligned coordinate as a pixel of one column: linear inside a
 * stretch, one to one above the first line and below the last.
 */
function toSide(t: Table, px: number, side: Side) {
  const col = t[side];
  const last = t.a.length - 1;
  if (px <= t.a[0]) return col[0] + (px - t.a[0]);
  if (px >= t.a[last]) return col[last] + (px - t.a[last]);
  const k = below(t.a, px);
  const span = t.a[k + 1] - t.a[k];
  return span > 0 ? col[k] + ((px - t.a[k]) / span) * (col[k + 1] - col[k]) : col[k];
}

function maxTop(f: Frame) {
  return Math.max(0, f.table.a[f.table.a.length - 1] + f.bottom - f.height);
}

/**
 * Where each column's scroll top goes when the aligned coordinate's top is at
 * `top` (pixels). The point the columns agree on moves from the top of the
 * view to its bottom as the reader goes from the start of the files to their
 * end, so both columns reach their first and last lines (Meld's sync point).
 */
export function columnTops(top: number, f: Frame) {
  const max = maxTop(f);
  const t = Math.min(max, Math.max(0, top));
  const share = max > 0 ? t / max : 0;
  const anchor = t + share * f.height;
  const at = (side: Side) => toSide(f.table, anchor, side) - share * f.height;
  return { top: t, old: at("old"), new: at("new") };
}

/**
 * The aligned top that puts a column's scroll top at `scrollTop` (for a
 * column scrolled by its own scroll bar or keys): the inverse of
 * `columnTops`, found by bisection since a column waiting inside a change
 * makes it flat there.
 */
export function topFromColumn(side: Side, scrollTop: number, f: Frame) {
  let lo = 0;
  let hi = maxTop(f);
  for (let i = 0; i < 40 && hi - lo > 0.5; i++) {
    const mid = (lo + hi) / 2;
    if (columnTops(mid, f)[side] < scrollTop) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The aligned top that brings aligned line position `v` a third of the way down the view. */
export function topFor(v: number, f: Frame) {
  const t = f.table;
  const k = below(t.v, v);
  const last = t.v.length - 1;
  const px = k >= last ? t.a[last] : t.a[k] + ((v - t.v[k]) / (t.v[k + 1] - t.v[k] || 1)) * (t.a[k + 1] - t.a[k]);
  return px - f.height / 3;
}

/**
 * A range the new column reports (its gutter "+", a drag) as lines of the new
 * file. The column is a one-sided diff: its changed lines sit on the
 * "additions" side with their file numbers, its unchanged ones may come on
 * the "deletions" side, counted alone (`kept`: their file numbers).
 */
export function newFileRange(range: SelectedLineRange, kept: Uint32Array): SelectedLineRange {
  const line = (n: number, side: SelectedLineRange["side"]) => (side === "deletions" ? (kept[n - 1] ?? n) : n);
  const endSide = range.endSide ?? range.side;
  return {
    start: line(range.start, range.side),
    end: line(range.end, endSide),
    side: "additions",
    endSide: "additions",
  };
}
