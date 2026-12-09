import { usePreferences } from "@/lib/state/preferences";

export type FileView = "list" | "tree";

/** List / tree preference shared by every changed-files list (VS Code's "View as Tree"). */
export function useFileView() {
  const view = usePreferences((s) => s.fileView);
  const set = usePreferences((s) => s.set);
  return [view, (v: FileView) => set("fileView", v)] as const;
}
