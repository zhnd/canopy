const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** YAML front matter (`---` … `---` at the very top) apart from the body, which Markdown would render as a rule and a paragraph. */
export function splitFrontMatter(content: string): { frontMatter: string | null; body: string } {
  const m = FRONT_MATTER.exec(content);
  return m ? { frontMatter: m[1], body: content.slice(m[0].length) } : { frontMatter: null, body: content };
}

/** GitHub's alert kinds, with their titles. */
export const ALERTS = {
  note: "注意",
  tip: "提示",
  important: "重要",
  warning: "警告",
  caution: "小心",
} as const;

export type AlertKind = keyof typeof ALERTS;

type MdNode = { type: string; value?: string; children?: MdNode[]; data?: Record<string, unknown> };

const ALERT_MARKER = /^\[!(note|tip|important|warning|caution)\][ \t]*\r?\n?/i;

/**
 * remark plugin for GitHub alerts: a blockquote whose first line is `[!NOTE]`
 * (TIP, IMPORTANT, WARNING, CAUTION) loses the marker and carries
 * `data-alert`, which the blockquote component renders as an alert.
 */
export function remarkAlerts() {
  const visit = (node: MdNode) => {
    if (node.type === "blockquote") {
      const text = node.children?.[0]?.type === "paragraph" ? node.children[0].children?.[0] : undefined;
      const m = text?.type === "text" && text.value ? ALERT_MARKER.exec(text.value) : null;
      if (text && m) {
        text.value = text.value!.slice(m[0].length);
        node.data = { ...node.data, hProperties: { dataAlert: m[1].toLowerCase() } };
      }
    }
    node.children?.forEach(visit);
  };
  return (tree: MdNode) => visit(tree);
}

type HastNode = {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

/** A fenced block's language and text, from its `<pre><code class="language-x">` element. */
export function fencedCode(pre: HastNode | undefined): { lang: string | null; code: string } {
  const code = pre?.children?.find((c) => c.tagName === "code");
  const classes = (code?.properties?.className as string[] | undefined) ?? [];
  const lang = classes.find((c) => c.startsWith("language-"))?.slice("language-".length) ?? null;
  const text = (n: HastNode): string => n.value ?? n.children?.map(text).join("") ?? "";
  return { lang, code: code ? text(code).replace(/\n$/, "") : "" };
}
