"use client";

import type { Props } from "./types";
import { useService } from "./use-service";

/** A ```mermaid block drawn as a diagram; on a syntax error, the message and the source. */
export function MermaidDiagram(props: Props) {
  const { code } = props;
  const { result } = useService(props);
  if (!result) return <div className="md-mermaid text-[12.5px] text-muted-foreground">正在绘制图表…</div>;
  if ("error" in result)
    return (
      <div className="md-mermaid-error">
        <p className="text-[12.5px] text-destructive">Mermaid 图表有语法错误：{result.error}</p>
        <pre>{code}</pre>
      </div>
    );
  // Mermaid's own output, sanitized by it in strict mode
  // biome-ignore lint/security/noDangerouslySetInnerHtml: an SVG Mermaid drew and sanitized (securityLevel "strict")
  return <div className="md-mermaid" dangerouslySetInnerHTML={{ __html: result.svg }} />;
}
