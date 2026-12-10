"use client";

import { Segmented } from "@/components/segmented";

import { MAIN_VIEWS } from "./constants";
import { useService } from "./use-service";

/** What fills the Git view's main area: the commit graph or a branch compare. */
export function GitMainSwitch() {
  const { value, onValueChange } = useService();
  return <Segmented label="主区域" value={value} options={MAIN_VIEWS} onChange={onValueChange} className="shrink-0" />;
}
