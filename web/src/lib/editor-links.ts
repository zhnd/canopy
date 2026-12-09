/** `vscode://file/<abs>[:line]` opens a file (at a line) in the local VS Code. */
export function vscodeUrl(absPath: string, line?: number | null) {
  return `vscode://file${encodeURI(absPath.startsWith("/") ? absPath : `/${absPath}`)}${line ? `:${line}` : ""}`;
}
