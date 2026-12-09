import type { ComponentType } from "react";

export type SegmentedOption = { value: string; label: string; icon?: ComponentType<{ className?: string }> };

export type SegmentedProps = {
  /** Accessible name of the group. */
  label: string;
  value: string;
  options: readonly SegmentedOption[];
  onChange: (value: string) => void;
};
