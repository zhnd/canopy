import type { ComponentType } from "react";

export type Flag = "regex" | "case_sensitive" | "whole_word";

export type SearchToggleProps = {
  flag: Flag;
  icon: ComponentType<{ className?: string }>;
  label: string;
  pressed: boolean;
  onToggle: (flag: Flag) => void;
};
