// Code navigation without a language server:
// - import specifiers resolve against the worktree's path list;
// - "go to definition" is a regex search for common declaration forms.
// Good enough for reading code; precise only where it can be.

const EXTENSIONS = [
  "",
  ".ts",
  ".tsx",
  ".d.ts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".vue",
  ".svelte",
  ".css",
  ".scss",
  ".json",
  ".rs",
  ".py",
  ".go",
];
const INDEX_FILES = ["/index.ts", "/index.tsx", "/index.js", "/index.jsx", "/mod.rs", "/__init__.py"];

function normalize(parts: string[]): string {
  const out: string[] = [];
  for (const p of parts) {
    if (!p || p === ".") continue;
    if (p === "..") out.pop();
    else out.push(p);
  }
  return out.join("/");
}

/** Does this token look like a module specifier? (quotes already stripped) */
export function looksLikeSpecifier(s: string): boolean {
  return /^(\.{1,2}\/|@\/|~\/|[@\w][\w.-]*\/)[\w./@-]*$/.test(s) || /^\.{1,2}$/.test(s);
}

/**
 * Resolve an import specifier written in `fromFile` to a path in the tree.
 * Relative specifiers resolve exactly; aliases (`@/x`, `~/x`, bare `pkg/x`)
 * fall back to the shortest tree path ending in the specifier.
 */
export function resolveImport(
  spec: string,
  fromFile: string,
  files: Set<string>,
  all: readonly string[],
): string | null {
  const tryBase = (base: string) => {
    for (const ext of EXTENSIONS) if (files.has(base + ext)) return base + ext;
    for (const idx of INDEX_FILES) if (files.has(base + idx)) return base + idx;
    return null;
  };

  if (spec.startsWith("./") || spec.startsWith("../") || spec === "." || spec === "..") {
    const dir = fromFile.split("/").slice(0, -1);
    return tryBase(normalize([...dir, ...spec.split("/")]));
  }

  const tail = spec.replace(/^(@|~)\//, "");
  if (!tail) return null;
  // nearest match to the current file wins: prefer candidates sharing the longest prefix
  const fromParts = fromFile.split("/");
  let best: string | null = null;
  let bestShared = -1;
  for (const p of all) {
    for (const suffix of [...EXTENSIONS, ...INDEX_FILES]) {
      const target = tail + suffix;
      if (p === target || p.endsWith(`/${target}`)) {
        const parts = p.split("/");
        let shared = 0;
        while (shared < parts.length && parts[shared] === fromParts[shared]) shared++;
        if (shared > bestShared || (shared === bestShared && best && p.length < best.length)) {
          best = p;
          bestShared = shared;
        }
      }
    }
  }
  return best;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Regex (ripgrep syntax) matching likely declarations of `name`. */
export function definitionPattern(name: string): string {
  const n = escapeRegExp(name);
  return [
    // keyword-introduced declarations across TS/JS, Rust, Go, Python, ...
    `\\b(function\\*?|class|interface|type|enum|namespace|const|let|var|fn|struct|trait|impl|mod|macro_rules!|def|func|module)\\s+${n}\\b`,
    // object / class members:  name(…) {   name = (…) =>   name: (…) =>
    `^\\s*(export\\s+)?(public\\s+|private\\s+|protected\\s+|static\\s+|async\\s+|readonly\\s+)*${n}\\s*(\\(|=\\s*(async\\s*)?\\(|:\\s*(async\\s*)?\\()`,
  ].join("|");
}

export function isIdentifier(s: string): boolean {
  return /^[A-Za-z_$][\w$]*$/.test(s) && s.length > 1;
}
