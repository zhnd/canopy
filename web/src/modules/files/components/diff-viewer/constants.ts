import { Columns2, Rows2, Spline } from "lucide-react";

/** The diff layouts, as the header's switch offers them. */
export const DIFF_LAYOUTS = [
  { value: "split", label: "左右对比", icon: Columns2 },
  { value: "fluid", label: "流式", icon: Spline, hint: "流式：两栏各按原样排，中间连线（Kaleidoscope）" },
  { value: "unified", label: "上下合并", icon: Rows2 },
] as const;

/** The commit view's: one list of many diffs, so no fluid layout. */
export const COMMIT_DIFF_LAYOUTS = [DIFF_LAYOUTS[0], DIFF_LAYOUTS[2]] as const;
