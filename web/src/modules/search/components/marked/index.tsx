import { markedParts } from "./libs";
import type { MarkedProps } from "./types";

/** Match line with highlights; leading indentation dropped so the hit stays visible. */
export function Marked({ text, ranges }: MarkedProps) {
  return (
    <>
      {markedParts(text, ranges).map((p) =>
        typeof p === "string" ? (
          p
        ) : (
          <mark key={p.key} className="rounded-[2px] bg-git-mod/20 text-foreground">
            {p.text}
          </mark>
        ),
      )}
    </>
  );
}
