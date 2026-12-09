import { EXTENSION_TO_FILE_FORMAT } from "@pierre/diffs";

/** The language highlighters know, keyed by extension and by name (`ts` and `typescript`). */
const LANGUAGE_EXTENSION = new Map<string, string>();
for (const [ext, lang] of Object.entries(EXTENSION_TO_FILE_FORMAT)) {
  LANGUAGE_EXTENSION.set(ext, ext);
  if (lang && !LANGUAGE_EXTENSION.has(lang)) LANGUAGE_EXTENSION.set(lang, ext);
}

/** A file name for a fenced block's language (`ts`, `typescript`, `shell`, …), from which the highlighter picks the grammar. */
export function codeFileName(lang: string | null): string {
  const key = (lang ?? "").toLowerCase();
  const ext = LANGUAGE_EXTENSION.get(key) ?? (key === "shell" || key === "console" ? "sh" : null);
  return ext ? `snippet.${ext}` : "snippet.txt";
}
