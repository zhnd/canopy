import { type ChangeEvent, type FormEvent, type KeyboardEvent, useState } from "react";

import type { PathFormProps } from "./types";

export function useService({ onSubmit, onCancel }: PathFormProps) {
  const [path, setPath] = useState("");
  const value = path.trim();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (value) onSubmit(value);
  };
  const change = (e: ChangeEvent<HTMLInputElement>) => setPath(e.target.value);
  const keyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    onCancel();
  };
  return { path, value, submit, change, keyDown };
}
