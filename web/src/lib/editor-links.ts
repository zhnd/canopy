import { usePreferences } from "./state/preferences";

/**
 * Opening a file in the local editor, through the URL scheme each editor
 * registers (`vscode://file/<abs>:<line>` and the like). The settings choose
 * the editor; "none" hides the action.
 */
export const EDITORS = {
  vscode: { label: "VS Code", scheme: "vscode" },
  "vscode-insiders": { label: "VS Code Insiders", scheme: "vscode-insiders" },
  cursor: { label: "Cursor", scheme: "cursor" },
  windsurf: { label: "Windsurf", scheme: "windsurf" },
  zed: { label: "Zed", scheme: "zed" },
} as const;

export type EditorId = keyof typeof EDITORS | "none";

/** `<scheme>://file/<abs>[:line]` opens a file (at a line) in the editor. */
export function editorUrl(editor: keyof typeof EDITORS, absPath: string, line?: number | null) {
  const path = encodeURI(absPath.startsWith("/") ? absPath : `/${absPath}`);
  return `${EDITORS[editor].scheme}://file${path}${line ? `:${line}` : ""}`;
}

/**
 * The chosen editor, to label and run "open in …"; null when the settings hide it.
 * Opening a custom URL scheme leaves the page as it is: the browser hands it to the app.
 */
export function useEditor() {
  const editor = usePreferences((s) => s.editor);
  if (editor === "none") return null;
  return {
    label: `在 ${EDITORS[editor].label} 中打开`,
    open: (absPath: string, line?: number | null) => window.open(editorUrl(editor, absPath, line), "_self"),
  };
}
