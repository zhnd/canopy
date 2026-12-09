import { useDebouncedInput } from "@/lib/use-debounced-input";

import type { ChangesFilterProps } from "./types";

export function useService({ value, onChange }: ChangesFilterProps) {
  const [text, onTextChange] = useDebouncedInput(value, onChange, 150);
  const clear = () => {
    onTextChange("");
    onChange("");
  };
  return { text, onTextChange, clear };
}
