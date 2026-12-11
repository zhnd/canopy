"use client";

import { Cloud, GitBranch, Tag } from "lucide-react";

import type { RefLabel } from "@/api";

import { CHIP } from "@/lib/styles";
import { cn } from "@/lib/utils";

import { REF_COLOR, REMOTE_REF_COLOR } from "../../graph";

export function RefBadge({ r, short }: { r: RefLabel; short?: boolean }) {
  const label = short && r.kind === "remote" ? r.name.replace(/^[^/]+\//, "") : r.name;
  const Icon = r.kind === "tag" ? Tag : r.kind === "remote" ? Cloud : GitBranch;
  const color = r.kind === "head" ? REF_COLOR : r.kind === "remote" ? REMOTE_REF_COLOR : undefined;
  return (
    <span
      className={cn(CHIP, !color && "bg-chrome-hover text-muted-foreground")}
      style={color ? { color, background: `color-mix(in srgb, ${color} 13%, transparent)` } : undefined}
      title={r.name}
    >
      <Icon className="size-3 shrink-0 opacity-75" />
      <span className="truncate">{label}</span>
    </span>
  );
}
