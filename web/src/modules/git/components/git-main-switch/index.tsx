"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { SEGMENT } from "./constants";
import { useService } from "./use-service";

/** What fills the Git view's main area: the commit graph or a branch compare. */
export function GitMainSwitch() {
  const { value, onValueChange } = useService();
  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={value}
      onValueChange={onValueChange}
      className="h-7 shrink-0 gap-0 rounded-lg bg-chrome-active p-0.5"
      aria-label="主区域"
    >
      <ToggleGroupItem value="graph" className={SEGMENT}>
        提交图
      </ToggleGroupItem>
      <ToggleGroupItem value="compare" className={SEGMENT}>
        对比
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
