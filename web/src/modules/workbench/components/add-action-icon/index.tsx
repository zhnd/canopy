"use client";

import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

import type { AddActionIconProps } from "./types";

/** The action's icon, a spinner while it waits. */
export function AddActionIcon({ action, className }: AddActionIconProps) {
  const Icon = action.pending ? Loader2 : action.icon;
  return <Icon className={cn("size-4 shrink-0", action.pending && "animate-spin", className)} strokeWidth={1.75} />;
}
