import type { Block, Ruler } from "../../fluid";

export type Props = {
  left: HTMLDivElement | null;
  right: HTMLDivElement | null;
  /** Each column's line positions, once its rows are drawn. */
  rulers: () => { old: Ruler; new: Ruler } | null;
  blocks: Block[];
  /** Width of the gutter between the columns, where the lines run. */
  gutter: number;
  /** The change the stepper is on (-1: none). */
  at: number;
};

/** One drawn line: a change's link across the gutter, the edge of its lines, or where it was removed from. */
export type Shape = { key: string; kind: Block["kind"]; d: string; active: boolean };
