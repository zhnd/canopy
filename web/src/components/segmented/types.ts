import type { ComponentType } from "react";

export type SegmentedOption = {
  value: string;
  /** The choice's name: its text, or with `iconOnly` its tooltip and accessible name. */
  label: string;
  icon?: ComponentType<{ className?: string }>;
  /** A longer tooltip than the label, for icon-only choices. */
  hint?: string;
};

export type SegmentedProps = {
  /** Accessible name of the group. */
  label: string;
  value: string;
  options: readonly SegmentedOption[];
  onChange: (value: string) => void;
  /** md: settings and view switches; sm: inside a header row. */
  size?: "md" | "sm";
  /** Icons only, each named by a tooltip (a header's layout switch). */
  iconOnly?: boolean;
  className?: string;
};
