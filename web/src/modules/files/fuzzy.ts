// Fuzzy file matcher for quick open. Subsequence match with VS Code-like
// preferences: basename hits, consecutive runs, word starts, short paths.
// ~30k paths per keystroke stays in the low milliseconds.

export type FuzzyHit = { path: string; score: number; positions: number[] };

const SEP = new Set(["/", "_", "-", ".", " "]);

export function fuzzyFilter(paths: readonly string[], query: string, limit = 50): FuzzyHit[] {
  const q = query.replace(/\s+/g, "").toLowerCase();
  if (!q) return [];
  const hits: FuzzyHit[] = [];
  for (const path of paths) {
    if (path.endsWith("/")) continue; // empty dirs
    const hit = score(path, q);
    if (hit) hits.push(hit);
  }
  hits.sort((a, b) => b.score - a.score || a.path.length - b.path.length);
  return hits.slice(0, limit);
}

function score(path: string, q: string): FuzzyHit | null {
  const lower = path.toLowerCase();
  const baseStart = lower.lastIndexOf("/") + 1;

  // Prefer a match fully inside the basename when one exists.
  const inBase = match(lower, q, baseStart);
  const positions = inBase ?? match(lower, q, 0);
  if (!positions) return null;

  let s = 0;
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i];
    s += 1;
    if (i > 0 && positions[i - 1] === p - 1) s += 5; // consecutive
    if (p === 0 || SEP.has(lower[p - 1])) s += 4; // word start
    if (path[p] !== lower[p] && p > 0 && path[p - 1] === lower[p - 1]) s += 2; // camelCase hump
    if (p >= baseStart) s += 3; // in basename
  }
  if (inBase) s += 10;
  if (lower.slice(baseStart).startsWith(q)) s += 15;
  s -= path.length * 0.05; // shorter paths first on ties
  return { path, score: s, positions };
}

/** Greedy left-to-right subsequence match starting at `from`. */
function match(lower: string, q: string, from: number): number[] | null {
  const out: number[] = [];
  let j = 0;
  for (let i = from; i < lower.length && j < q.length; i++) {
    if (lower[i] === q[j]) {
      out.push(i);
      j++;
    }
  }
  return j === q.length ? out : null;
}

/** `src/app.ts:42` or `app:42:7` -> query + line. */
export function splitLineSuffix(input: string): { query: string; line: number | null } {
  const m = input.match(/^(.*?):(\d+)(?::\d+)?$/);
  if (!m) return { query: input, line: null };
  return { query: m[1], line: Number(m[2]) };
}
