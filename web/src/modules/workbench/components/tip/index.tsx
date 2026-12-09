import { TEXT_X as textX } from "./constants";
import type { TipProps } from "./types";

export function Tip({ x, y, label, live, add, del, files }: TipProps) {
  return (
    <g>
      {live && (
        <circle
          cx={x}
          cy={y}
          r={9}
          className="origin-center fill-signal/25 motion-safe:animate-ping [transform-box:fill-box]"
        />
      )}
      <circle cx={x} cy={y} r={5.5} className={live ? "fill-signal" : "fill-current"} />
      <path
        d={`M${x + 10} ${y} H${textX - 8}`}
        className="stroke-current opacity-15"
        strokeWidth={1}
        strokeDasharray="2 3"
      />
      <text x={textX} y={y + 4.5} className="fill-current font-mono text-[13px]">
        {label}
      </text>
      {files !== undefined && (
        <text x={textX} y={y + 23} className="font-mono text-[11.5px]">
          <tspan className="fill-muted-foreground">{files} 个文件 </tspan>
          <tspan className="fill-git-add">+{add}</tspan>
          <tspan className="fill-git-del"> −{del}</tspan>
          {live && <tspan className="fill-signal"> 正在改动</tspan>}
        </text>
      )}
    </g>
  );
}
