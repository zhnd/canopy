import type { KeyboardEvent } from "react";

import { useDebouncedInput } from "@/lib/use-debounced-input";

import type { FontSearchInputProps } from "./types";

export function useService({ value, onQuery, onKey }: FontSearchInputProps) {
  const [text, setText, flush] = useDebouncedInput(value, onQuery, 80);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter") return;
    e.preventDefault();
    onKey(e.key, text);
    if (text !== value) flush();
  };
  return { text, setText, onKeyDown };
}
