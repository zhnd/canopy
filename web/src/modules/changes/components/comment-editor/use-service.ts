import { type KeyboardEvent, useState } from "react";

import type { CommentEditorProps } from "./types";

export function useService({ initial = "", onSave, onCancel }: CommentEditorProps) {
  const [text, setText] = useState(initial);
  const empty = text.trim() === "";
  const save = () => {
    if (!empty) onSave(text.trim());
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // typing is the box's: keep ⌥↓, F7, ⌥Z and the like from reaching the workbench's shortcuts
    e.stopPropagation();
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      save();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    }
  };
  return { text, setText, empty, save, onKeyDown };
}
