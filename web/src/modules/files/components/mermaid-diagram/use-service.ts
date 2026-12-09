import { useTheme } from "next-themes";
import { useEffect, useId, useState } from "react";

import type { Props } from "./types";

/**
 * Draw the diagram with Mermaid, loaded on first use (it is large). Strict
 * security: labels are text, links and scripts in the source do nothing.
 * Drawn again when the source or the theme changes.
 */
export function useService({ code }: Props) {
  const { resolvedTheme } = useTheme();
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const [result, setResult] = useState<{ svg: string } | { error: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { default: mermaid } = await import("mermaid");
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: resolvedTheme === "dark" ? "dark" : "neutral",
          fontFamily: "var(--font-sans)",
        });
        const { svg } = await mermaid.render(id, code);
        if (!cancelled) setResult({ svg });
      } catch (e) {
        // on a syntax error Mermaid leaves its scratch element (`d` + id) in <body>
        document.getElementById(`d${id}`)?.remove();
        if (!cancelled) setResult({ error: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code, resolvedTheme, id]);

  return { result };
}
