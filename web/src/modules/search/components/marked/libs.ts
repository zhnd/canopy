import type { MarkedPart } from "./types";

/** Splits a match line into plain and highlighted parts, leading indentation dropped. */
export function markedParts(text: string, ranges: [number, number][]): MarkedPart[] {
  const indent = text.length - text.trimStart().length;
  const shown = text.slice(indent);
  const out: MarkedPart[] = [];
  let at = 0;
  for (const [s0, e0] of ranges) {
    const s = Math.max(s0 - indent, 0);
    const e = Math.max(e0 - indent, 0);
    if (e <= at) continue;
    if (s > at) out.push(shown.slice(at, s));
    out.push({ key: s, text: shown.slice(Math.max(s, at), e) });
    at = e;
  }
  out.push(shown.slice(at));
  return out;
}
