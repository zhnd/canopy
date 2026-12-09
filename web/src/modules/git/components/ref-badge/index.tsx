"use client";

import { Cloud, GitBranch, Tag } from "lucide-react";

import type { RefLabel } from "@/api";

import { REF_COLOR, REMOTE_REF_COLOR } from "../../graph";

export function RefBadge({ r, short }: { r: RefLabel; short?: boolean }) {
  const label = short && r.kind === "remote" ? r.name.replace(/^[^/]+\//, "") : r.name;
  const Icon = r.kind === "tag" ? Tag : r.kind === "remote" ? Cloud : GitBranch;
  const color = r.kind === "head" ? REF_COLOR : r.kind === "remote" ? REMOTE_REF_COLOR : undefined;
  return (
    <span
      className="flex min-w-0 items-center gap-1 rounded-full border px-1.5 text-[11px] leading-[18px]"
      style={color ? { color, borderColor: `${color}66` } : undefined}
      title={r.name}
    >
      <Icon className="size-3 shrink-0" />
      <span className="truncate">{label}</span>
    </span>
  );
}
