"use client";

import { List, ListTree } from "lucide-react";

import type { FileView } from "../../use-file-view";

export function FileViewToggle({ view, onChange }: { view: FileView; onChange: (v: FileView) => void }) {
  const next = view === "list" ? "tree" : "list";
  const Icon = view === "list" ? ListTree : List;
  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      aria-label={next === "tree" ? "按目录树显示" : "按列表显示"}
      title={next === "tree" ? "按目录树显示" : "按列表显示"}
      className="rounded p-0.5 text-muted-foreground hover:bg-chrome-active hover:text-foreground"
    >
      <Icon className="size-3.5" />
    </button>
  );
}
