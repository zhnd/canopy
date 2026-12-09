"use client";

import { CIRCLE_RADIUS, type GraphRow, rowShape, SWIMLANE_HEIGHT } from "../../graph";

/**
 * The lanes and node of one commit row (VS Code's renderSCMHistoryItemGraph),
 * with lanes at `xs`: the positions shared by the rows on screen, where lanes
 * only passing by are folded narrow and drawn lighter (see lanePositions).
 */
export function GraphSvg({ row, xs }: { row: GraphRow; xs?: number[] }) {
  const shape = rowShape(row, xs);
  const { circle } = shape;
  return (
    <svg width={shape.width} height={SWIMLANE_HEIGHT} className="shrink-0 overflow-visible" aria-hidden>
      {shape.paths.map((p, i) => (
        <path
          // biome-ignore lint/suspicious/noArrayIndexKey: the row's segments are redrawn whole, in order
          key={i}
          d={p.d}
          stroke={p.color}
          strokeWidth={p.faint ? 1 : 1.5}
          strokeOpacity={p.faint ? 0.45 : 1}
          fill="none"
          strokeLinecap="round"
        />
      ))}
      {circle.kind === "head" ? (
        <>
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS + 2.5} fill={circle.color} />
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS - 0.5} className="fill-island" />
        </>
      ) : circle.kind === "merge" ? (
        <>
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS + 1.5} fill={circle.color} />
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS - 1} className="fill-island" />
          <circle cx={circle.cx} cy={circle.cy} r={CIRCLE_RADIUS - 2.5} fill={circle.color} />
        </>
      ) : (
        <circle
          cx={circle.cx}
          cy={circle.cy}
          r={CIRCLE_RADIUS}
          fill={circle.color}
          className="stroke-island"
          strokeWidth={1.5}
        />
      )}
    </svg>
  );
}
