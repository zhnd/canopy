import type { Blame } from "@/api";
import { formatTime, type TimeFormat } from "@/lib/time";

/** What the end of a line says about its last change: who, when and the commit's summary. */
export function blameText(blame: Blame, line: number, format: TimeFormat): string | null {
  const hit = blame.ranges.find(([start, count]) => line >= start && line < start + count);
  const info = hit && blame.commits[hit[2]];
  if (!info) return null;
  if (info.uncommitted) return "尚未提交的改动";
  return `${info.author}，${formatTime(info.time, format)} · ${info.summary}`;
}
