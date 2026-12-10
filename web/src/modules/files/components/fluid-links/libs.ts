import type { Ruler } from "../../fluid";
import type { Props, Shape } from "./types";

export type Geometry = Pick<Props, "blocks" | "gutter" | "at"> & {
  left: HTMLDivElement;
  right: HTMLDivElement;
  rulers: { old: Ruler; new: Ruler };
};

/**
 * Kaleidoscope's drawing: a side with lines gets an edge along the gutter; a
 * side without any gets a line across its column where the change was removed
 * from or goes to; a line across the gutter joins the two. It meets a side
 * with lines in the middle of the part on screen, so a change taller than the
 * view still gets a short, readable line. Only the changes on screen are
 * measured: the blocks go down both files in order, so the first and last on
 * screen are found by halving.
 */
export function linkShapes({ left, right, blocks, gutter, at, rulers }: Geometry): Shape[] {
  const height = left.clientHeight;
  const xL = left.offsetWidth;
  const xR = xL + gutter;
  const yL = (i: number) => rulers.old.lineTop(i) - left.scrollTop;
  const yR = (i: number) => rulers.new.lineTop(i) - right.scrollTop;
  const mid = (a: number, b: number) => (a === b ? a : (Math.max(a, 0) + Math.min(b, height)) / 2);
  const out: Shape[] = [];
  // the first block reaching the top of the view on either side, the last starting above its bottom
  const first = search(blocks.length, (i) => {
    const b = blocks[i];
    return Math.max(yL(b.old.at + b.old.count), yR(b.new.at + b.new.count)) >= 0;
  });
  const end = search(blocks.length, (i) => {
    const b = blocks[i];
    return Math.min(yL(b.old.at), yR(b.new.at)) > height;
  });
  for (let i = first; i < end; i++) {
    const b = blocks[i];
    const l0 = yL(b.old.at);
    const l1 = b.old.count ? yL(b.old.at + b.old.count) : l0;
    const r0 = yR(b.new.at);
    const r1 = b.new.count ? yR(b.new.at + b.new.count) : r0;
    // off screen on both sides, and not crossing the screen either
    if (Math.max(l1, r1) < 0 || Math.min(l0, r0) > height) continue;
    const active = i === at;
    const shape = (part: string, d: string) => out.push({ key: `${i}:${part}`, kind: b.kind, d, active });
    if (b.old.count) shape("l", `M ${xL - 1} ${l0} V ${l1}`);
    else shape("l", `M 0 ${l0} H ${xL}`);
    if (b.new.count) shape("r", `M ${xR + 1} ${r0} V ${r1}`);
    else shape("r", `M ${xR} ${r0} H ${xR + right.clientWidth}`);
    // a side entirely off screen keeps its real middle, so the line points the right way
    const a = l1 < 0 || l0 > height ? (l0 + l1) / 2 : mid(l0, l1);
    const z = r1 < 0 || r0 > height ? (r0 + r1) / 2 : mid(r0, r1);
    const half = gutter / 2;
    shape("link", `M ${xL} ${a} C ${xL + half} ${a}, ${xR - half} ${z}, ${xR} ${z}`);
  }
  return out;
}

/** The first index in [0, n) for which `pred` holds (it turns true once and stays true), or n. */
function search(n: number, pred: (i: number) => boolean) {
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pred(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
