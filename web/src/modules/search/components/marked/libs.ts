import type { MarkedPart } from "./types";

/** Characters of leading context kept before the first match when trimming long lines. */
const LEAD_CONTEXT = 14;
/** Only trim leading text when the first match starts past this offset (keeps short lines intact). */
const TRIM_THRESHOLD = 22;

/**
 * Splits a match line into plain and highlighted parts. Leading indentation is
 * dropped, and when the first match is deep into a long line we anchor the
 * snippet shortly before it so the hit stays visible in a narrow side bar.
 */
export function markedParts(text: string, ranges: [number, number][]): MarkedPart[] {
  const indent = text.length - text.trimStart().length;
  const firstStart = ranges[0] ? Math.max(ranges[0][0] - indent, 0) : 0;
  const trim = firstStart > TRIM_THRESHOLD ? firstStart - LEAD_CONTEXT : 0;
  const offset = indent + trim;
  const shown = text.slice(offset);
  const out: MarkedPart[] = trim > 0 ? ["…"] : [];
  let at = 0;
  for (const [s0, e0] of ranges) {
    const s = Math.max(s0 - offset, 0);
    const e = Math.max(e0 - offset, 0);
    if (e <= at) continue;
    if (s > at) out.push(shown.slice(at, s));
    out.push({ key: s, text: shown.slice(Math.max(s, at), e) });
    at = e;
  }
  out.push(shown.slice(at));
  return out;
}
