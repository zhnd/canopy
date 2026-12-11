import type { DiffLineAnnotation, SelectedLineRange } from "@pierre/diffs";
import type { CodeViewAnnotationArgs, CodeViewDiffItem } from "@pierre/diffs/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { codeOptions, useCodeThemeType } from "@/lib/highlight";
import { useCodeLineHeight, usePreferences } from "@/lib/state/preferences";

import { useGoToDefinition } from "../../definition";
import {
  alignedAt,
  alignment,
  changedLinesCss,
  columnRuler,
  diffBlocks,
  foldGaps,
  keptLineNumbers,
  observeColumns,
  oneSided,
  scrollsInside,
} from "../../fluid";
import { tokenClickOption } from "../../libs";
import { useFindShortcut, type ViewerHandle } from "../../viewer";
import {
  columnTops,
  type Frame,
  newFileRange,
  pixelTable,
  refreshTable,
  type Table,
  topFor,
  topFromColumn,
} from "./libs";
import type { Props } from "./types";

/** A column's rendered diff, as far as unfolding goes (its public expandHunk). */
type Expandable = { expandHunk: (hunk: number, direction: "up" | "down" | "both", lines?: number) => void };

const expandable = (handle: ViewerHandle | null) =>
  handle?.getInstance()?.getRenderedItems()[0]?.instance as Expandable | undefined;

export function useService({ worktree, path, oldName, diff, version, only, at, target, lineTarget, comments }: Props) {
  const lineHeight = useCodeLineHeight();
  const themeType = useCodeThemeType();
  const wrap = usePreferences((s) => s.wrap);
  const indicators = usePreferences((s) => s.diffIndicators);
  const goToDefinition = useGoToDefinition(worktree);
  const blocks = useMemo(() => diffBlocks(diff), [diff]);
  // where each column can fold: the lines between the diff's hunks
  const gaps = useMemo(() => ({ old: foldGaps(diff, "old"), new: foldGaps(diff, "new") }), [diff]);
  const segments = useMemo(
    () => alignment(blocks, diff.deletionLines.length, diff.additionLines.length),
    [blocks, diff],
  );

  const ids = { old: `old:${path}`, new: `new:${path}` };
  // CodeView redraws an item only when its version changes: count every new content and comment thread
  const contentKey = `${path}:${oldName}:${version}:${comments?.signature ?? ""}`;
  const [revision, setRevision] = useState({ key: contentKey, n: 1 });
  if (revision.key !== contentKey) setRevision({ key: contentKey, n: revision.n + 1 });
  // each column is a one-sided diff, so unchanged regions fold as in any diff
  // comments sit under new-file lines, which keep their numbers on the new column's "additions" side
  const annotations = comments?.annotations;
  const items = useMemo(() => {
    const item = (side: "old" | "new", name: string, notes?: DiffLineAnnotation[]): CodeViewDiffItem[] => [
      {
        id: `${side}:${path}`,
        type: "diff",
        fileDiff: { ...oneSided(diff, side, `${worktree}:fluid-${side}:${path}:${version}`), name },
        annotations: notes,
        version: revision.n,
      },
    ];
    const notes = annotations?.filter((a) => a.side === "additions");
    return { old: item("old", oldName), new: item("new", path, notes) };
  }, [diff, worktree, path, oldName, version, revision.n, annotations]);

  // The gutter "+" on the new column comments on the selected lines (a drag), else the
  // hovered one, as new-file lines; the selection is cleared once the library is done.
  const kept = useMemo(() => keptLineNumbers(diff, "new"), [diff]);
  const addComment = useRef<(range: SelectedLineRange) => void>(() => {});
  addComment.current = (range) => {
    comments?.onAdd(newFileRange(range, kept), diff);
    requestAnimationFrame(() => handles.new.current?.setSelectedLines(null));
  };
  const hasComments = !!comments;
  const renderAnnotation = comments
    ? (...[annotation]: CodeViewAnnotationArgs<undefined>) => comments.render(annotation as DiffLineAnnotation, diff)
    : undefined;

  const options = useMemo(() => {
    const base = {
      ...codeOptions,
      themeType,
      // keep the virtualizer's row height in sync with the CSS line height
      itemMetrics: { lineHeight },
      overflow: wrap ? ("wrap" as const) : ("scroll" as const),
      disableFileHeader: true,
      lineHoverHighlight: "both" as const,
      // one column per side; the tints and markers are this layout's own (changedLinesCss)
      diffStyle: "unified" as const,
      disableBackground: true,
      diffIndicators: "none" as const,
      hunkSeparators: "line-info" as const,
      expansionLineCount: 20,
      // a line number selects its line, shift-click a range, as in the other layouts
      enableLineSelection: true,
    };
    return {
      old: { ...base, unsafeCSS: codeOptions.unsafeCSS + changedLinesCss(blocks, "old", indicators) },
      new: {
        ...base,
        unsafeCSS: codeOptions.unsafeCSS + changedLinesCss(blocks, "new", indicators),
        onTokenClick: tokenClickOption(path, goToDefinition),
        // comments: a "+" beside the hovered line's number; drag it over lines to comment on several
        enableGutterUtility: hasComments,
        onGutterUtilityClick: hasComments ? (range: SelectedLineRange) => addComment.current(range) : undefined,
      },
    };
  }, [themeType, lineHeight, wrap, blocks, indicators, path, goToDefinition, hasComments]);

  const handles = { old: useRef<ViewerHandle | null>(null), new: useRef<ViewerHandle | null>(null) };
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  // ⌘F: the new column's search (the two-column views' own is not mounted here)
  useFindShortcut(only ? handles[only] : handles.new, container);
  const [left, setLeft] = useState<HTMLDivElement | null>(null);
  const [right, setRight] = useState<HTMLDivElement | null>(null);

  // where each column's lines are (null until both have drawn rows)
  // biome-ignore lint/correctness/useExhaustiveDependencies: the handles are refs; `wrap` and `diff` change row heights
  const rulers = useCallback(() => {
    if (!left || !right) return null;
    const old = columnRuler(
      left,
      handles.old.current?.getInstance(),
      ids.old,
      gaps.old,
      diff.deletionLines.length,
      lineHeight,
    );
    const neu = columnRuler(
      right,
      handles.new.current?.getInstance(),
      ids.new,
      gaps.new,
      diff.additionLines.length,
      lineHeight,
    );
    return old && neu ? { old, new: neu } : null;
  }, [left, right, diff, gaps, lineHeight, wrap, ids.old, ids.new]);

  // the aligned coordinate's top, in pixels: what scrolling moves
  const top = useRef(0);
  const scrollTo = useRef<(v: number) => void>(() => {});
  // another file starts at its top
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on a new path only
  useEffect(() => {
    top.current = 0;
  }, [path]);

  // Scrolling: the wheel moves the aligned coordinate and both columns follow
  // it; a column scrolled by its own scroll bar or keys moves the other.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the handles are refs, read when a fold is unfolded
  useEffect(() => {
    if (only || !container || !left || !right) return;
    // scroll tops this code set, so their scroll events are not taken for the reader's
    const expected = { old: -1, new: -1 };
    // Unfolding "N 行未修改" in one column unfolds the same in the other (both
    // have the real diff's hunks): a click on a fold bar's button is repeated
    // on the other column through its expandHunk, with what the bar's
    // buttons say (the library's own reading of them: a hunk, a direction,
    // all of it with "全部展开" or Shift).
    const onExpandClick = (e: MouseEvent) => {
      const path = e.composedPath();
      const button = path.find(
        (n): n is HTMLElement => n instanceof HTMLElement && n.hasAttribute("data-expand-button"),
      );
      const bar = path.find((n): n is HTMLElement => n instanceof HTMLElement && n.hasAttribute("data-expand-index"));
      if (!button || !bar) return;
      const all = button.hasAttribute("data-expand-all-button") || e.shiftKey;
      const direction = all ? "both" : button.hasAttribute("data-expand-up") ? "up" : "down";
      const other = path.includes(left) ? handles.new.current : handles.old.current;
      const hunk = Number(bar.dataset.expandIndex);
      requestAnimationFrame(() => {
        expandable(other)?.expandHunk(hunk, direction, all ? Number.POSITIVE_INFINITY : undefined);
        // the columns grew: place them again and redraw the lines
        requestAnimationFrame(() => {
          apply(top.current);
          left.dispatchEvent(new Event("scroll"));
        });
      });
    };
    // the pixel table, built again only when a column's layout changed
    let table: { widths: string; heights: string; table: Table } | null = null;
    const frame = (): Frame | null => {
      const r = rulers();
      if (!r) return null;
      const widths = `${left.clientWidth}:${right.clientWidth}`;
      const heights = `${left.scrollHeight}:${right.scrollHeight}`;
      if (!table || table.widths !== widths) table = { widths, heights, table: pixelTable(segments, r) };
      else if (table.heights !== heights) {
        // rows near the view changed height: measure a few screens around each column's view again
        const near = (el: HTMLElement): [number, number] => [
          el.scrollTop - 2 * el.clientHeight,
          el.scrollTop + 3 * el.clientHeight,
        ];
        table = {
          widths,
          heights,
          table: refreshTable(table.table, segments, r, { old: near(left), new: near(right) }),
        };
      }
      // the last boundary is the end of the new file
      const bottom = right.scrollHeight - table.table.new[table.table.new.length - 1];
      return { height: right.clientHeight, bottom, table: table.table };
    };
    const set = (el: HTMLElement, side: "old" | "new", value: number) => {
      const v = Math.round(Math.min(el.scrollHeight - el.clientHeight, Math.max(0, value)));
      expected[side] = v;
      if (Math.abs(el.scrollTop - v) >= 1) el.scrollTop = v;
    };
    // Wrapped lines not drawn yet have an estimated height: once a scroll draws
    // them, the columns grow, and the same aligned top lands elsewhere. Place
    // the columns again until their heights stop changing.
    let settle = 0;
    let heights = "";
    const measure = () => `${left.scrollHeight}:${right.scrollHeight}`;
    // `only`: the one column to move, the other leading (it stays put while
    // the heights settle too). `dir`: the wheel's direction. The point the
    // columns agree on slides down the view as the reader goes on, so a column
    // waiting inside a change would creep back a few pixels per step: it holds
    // still instead.
    const apply = (next: number, only?: "old" | "new", dir = 0) => {
      const f = frame();
      if (!f) return;
      const tops = columnTops(next, f);
      top.current = tops.top;
      const hold = (el: HTMLElement, v: number) =>
        dir > 0 ? Math.max(v, el.scrollTop) : dir < 0 ? Math.min(v, el.scrollTop) : v;
      if (only !== "new") set(left, "old", hold(left, tops.old));
      if (only !== "old") set(right, "new", hold(right, tops.new));
      heights = measure();
      cancelAnimationFrame(settle);
      // a few frames: the code view draws the rows a scroll brought into view within them
      let frames = 0;
      settle = requestAnimationFrame(function again() {
        if (measure() !== heights) {
          heights = measure();
          const g = frame();
          if (g && only) {
            // one column leads (its scroll bar, a comment thread growing in it): it stays, the other follows
            const lead = only === "old" ? "new" : "old";
            const t = columnTops(topFromColumn(lead, (lead === "old" ? left : right).scrollTop, g), g);
            top.current = t.top;
            if (only === "old") set(left, "old", t.old);
            else set(right, "new", t.new);
          } else if (g) {
            const t = columnTops(top.current, g);
            set(left, "old", t.old);
            set(right, "new", t.new);
          }
        }
        if (frames++ < 10) settle = requestAnimationFrame(again);
      });
    };
    // the change stepper's: bring aligned line position `v` a third of the way down
    scrollTo.current = (v) => {
      const f = frame();
      if (f) apply(topFor(v, f));
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // pinch zoom, or sideways: each column's code scrolls across by itself
      if (!frame()) return; // not laid out: the column scrolls by itself
      // a wheel turn ends any press the window missed (released outside it)
      release();
      // a comment box (or anything else inside a column) that can scroll this way takes the wheel
      const path = e.composedPath();
      const column = path.includes(left) ? left : right;
      if (scrollsInside(path, column, e.deltaY)) return;
      e.preventDefault();
      wheeled = performance.now();
      const unit = e.deltaMode === 1 ? lineHeight : e.deltaMode === 2 ? right.clientHeight : 1;
      apply(top.current + e.deltaY * unit, undefined, Math.sign(e.deltaY));
    };
    // A column also moves by itself: the code view keeps its content in place
    // when drawn rows replace estimated heights. Only a scroll right after the
    // reader pressed in the column (its scroll bar) or typed there (page keys)
    // is theirs; any other is put back where the aligned coordinate says.
    const pressed = { old: false, new: false };
    const typed = { old: 0, new: 0 };
    const press = (side: "old" | "new") => () => {
      pressed[side] = true;
    };
    const release = () => {
      pressed.old = false;
      pressed.new = false;
    };
    const onKey = (e: KeyboardEvent) => {
      const side = e.target instanceof Node && left.contains(e.target) ? "old" : "new";
      typed[side] = performance.now();
    };
    let replace = 0;
    const onScroll = (side: "old" | "new") => () => {
      const el = side === "old" ? left : right;
      if (Math.abs(el.scrollTop - expected[side]) < 2) return;
      if (!pressed[side] && performance.now() - typed[side] > 600) {
        cancelAnimationFrame(replace);
        replace = requestAnimationFrame(() => apply(top.current));
        return;
      }
      const f = frame();
      if (!f) return;
      const next = topFromColumn(side, el.scrollTop, f);
      expected[side] = el.scrollTop;
      apply(next, side === "old" ? "new" : "old");
    };
    const onLeft = onScroll("old");
    const onRight = onScroll("new");
    const onPressLeft = press("old");
    const onPressRight = press("new");
    container.addEventListener("wheel", onWheel, { passive: false });
    container.addEventListener("click", onExpandClick);
    container.addEventListener("keydown", onKey);
    left.addEventListener("pointerdown", onPressLeft);
    right.addEventListener("pointerdown", onPressRight);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    left.addEventListener("scroll", onLeft, { passive: true });
    right.addEventListener("scroll", onRight, { passive: true });
    // A column's content changed height: a comment thread under a line of the
    // new column opened, closed or was resized, or rows were drawn. The column
    // the reader is working in stays where it is and the other follows: the
    // one they are pressing (its scroll bar) or typing in, else the new one,
    // where comments are. While the wheel turns, the settle loop has it.
    let resized = 0;
    let wheeled = 0;
    const stopObserving = observeColumns([left, right], () => {
      cancelAnimationFrame(resized);
      resized = requestAnimationFrame(() => {
        const f = frame();
        if (!f || performance.now() - wheeled < 300) return;
        const lead = pressed.old || performance.now() - typed.old < 600 ? "old" : "new";
        const el = lead === "old" ? left : right;
        expected[lead] = el.scrollTop;
        apply(topFromColumn(lead, el.scrollTop, f), lead === "old" ? "new" : "old");
      });
    });
    // place both columns once their rows are drawn (and again when the diff or the wrapping changes)
    let tries = 0;
    let raf = requestAnimationFrame(function first() {
      if (!frame() && tries++ < 120) raf = requestAnimationFrame(first);
      else apply(top.current);
    });
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(settle);
      cancelAnimationFrame(replace);
      cancelAnimationFrame(resized);
      stopObserving();
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("click", onExpandClick);
      container.removeEventListener("keydown", onKey);
      left.removeEventListener("pointerdown", onPressLeft);
      right.removeEventListener("pointerdown", onPressRight);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
      left.removeEventListener("scroll", onLeft);
      right.removeEventListener("scroll", onRight);
    };
  }, [only, container, left, right, rulers, segments, lineHeight]);

  // the change stepper: bring the change a third of the way down
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new request only, with the layout as it is then
  useEffect(() => {
    const b = target && blocks[target.index];
    if (!b) return;
    if (only) {
      handles[only].current?.scrollTo({ type: "line", id: ids[only], lineNumber: b[only].at + 1, align: "center" });
      return;
    }
    scrollTo.current(b.old.count ? alignedAt(segments, b.old.at, "old") : alignedAt(segments, b.new.at, "new"));
  }, [target]);

  // explicit line jump (e.g. clicking a review comment in CommentsPanel)
  // biome-ignore lint/correctness/useExhaustiveDependencies: on a new request only, with the layout as it is then
  useEffect(() => {
    if (!lineTarget) return;
    if (only) {
      handles[only].current?.scrollTo({ type: "line", id: ids[only], lineNumber: lineTarget.line, align: "center" });
      return;
    }
    const side = lineTarget.side === "deletions" ? "old" : "new";
    scrollTo.current(alignedAt(segments, Math.max(0, lineTarget.line - 1), side));
  }, [lineTarget]);

  return {
    handles,
    items,
    options,
    renderAnnotation,
    setContainer,
    left,
    right,
    setLeft,
    setRight,
    rulers,
    blocks,
    at,
    only,
  };
}
