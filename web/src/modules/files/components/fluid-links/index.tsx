"use client";

import type { Props } from "./types";
import { useService } from "./use-service";

const STROKE = { add: "var(--git-add)", del: "var(--git-del)", mod: "var(--git-mod)" } as const;

/** The lines joining each change's two sides across the fluid layout's gutter, over both columns. */
export function FluidLinks(props: Props) {
  const { shapes } = useService(props);
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-hidden">
      {shapes.map((s) => (
        <path
          key={s.key}
          d={s.d}
          fill="none"
          stroke={STROKE[s.kind]}
          strokeWidth={s.active ? 2.5 : 1.5}
          strokeOpacity={s.active ? 1 : 0.8}
        />
      ))}
    </svg>
  );
}
