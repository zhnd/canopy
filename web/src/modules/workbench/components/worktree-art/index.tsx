import { cn } from "@/lib/utils";

import { Tip } from "../tip";
import { LANE, LINE as line } from "./constants";

/** Lanes like the commit graph: main, and two agent worktrees forked from it. */
export function WorktreeArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 340 300"
      className={cn(className)}
      role="img"
      aria-label="从 main 分出的两个 agent 工作区，各自带着改动"
    >
      {/* lanes */}
      {/* the outer worktree forks from an older commit, so lanes never cross */}
      <path d={`M${LANE[0]} 132 V292`} className={line} strokeWidth={2} fill="none" />
      <path
        d={`M${LANE[0]} 196 C${LANE[0]} 176 ${LANE[1]} 184 ${LANE[1]} 164 V80`}
        className={line}
        strokeWidth={2}
        fill="none"
      />
      <path
        d={`M${LANE[0]} 268 C${LANE[0]} 248 ${LANE[2]} 256 ${LANE[2]} 236 V28`}
        className={line}
        strokeWidth={2}
        fill="none"
      />

      {/* commits */}
      {[
        [LANE[2], 96],
        [LANE[2], 176],
        [LANE[1], 128],
        [LANE[0], 196],
        [LANE[0], 232],
        [LANE[0], 268],
      ].map(([x, y]) => (
        <circle
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          r={4}
          className="fill-island stroke-current opacity-45"
          strokeWidth={2}
        />
      ))}

      {/* worktree tips */}
      <Tip x={LANE[2]} y={28} live label="agent/search" add={48} del={12} files={5} />
      <Tip x={LANE[1]} y={80} label="agent/login-fix" add={9} del={3} files={2} />
      <Tip x={LANE[0]} y={132} label="main" />
    </svg>
  );
}
