import { useEffect, useState } from "react";

import { observeColumns } from "../../fluid";
import { linkShapes } from "./libs";
import type { Props, Shape } from "./types";

const NONE: Shape[] = [];

/**
 * The lines between the fluid layout's columns, redrawn on every scroll and
 * resize (once per frame), only for the changes on screen.
 */
export function useService({ left, right, rulers, blocks, gutter, at }: Props) {
  const [shapes, setShapes] = useState<Shape[]>(NONE);
  useEffect(() => {
    if (!left || !right) return;
    let frame = 0;
    let tries = 0;
    const draw = () => {
      frame = 0;
      const r = rulers();
      // the code views draw their rows a moment after mounting: try again until they have
      if (!r) {
        if (tries++ < 120) frame = requestAnimationFrame(draw);
        return;
      }
      setShapes(linkShapes({ left, right, blocks, gutter, at, rulers: r }));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    schedule();
    left.addEventListener("scroll", schedule, { passive: true });
    right.addEventListener("scroll", schedule, { passive: true });
    // wrapped rows change height as the column's width does, or as they are first drawn; comment threads grow
    const stop = observeColumns([left, right], schedule);
    return () => {
      cancelAnimationFrame(frame);
      left.removeEventListener("scroll", schedule);
      right.removeEventListener("scroll", schedule);
      stop();
    };
  }, [left, right, rulers, blocks, gutter, at]);
  return { shapes };
}
