import type { ReviewComment } from "./comments-store";
import { splitSuggestions } from "./libs";

/** The fence language for a path, by extension ("ts", "rs"); none when unknown. */
function fenceLang(path: string) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** A fence that the quoted code cannot close early: longer than any run of backticks in it. */
function fence(code: string) {
  const longest = Math.max(2, ...[...code.matchAll(/`+/g)].map((m) => m[0].length));
  return "`".repeat(longest + 1);
}

function where(c: ReviewComment) {
  const lines = c.start === c.end ? `第 ${c.start} 行` : `第 ${c.start}–${c.end} 行`;
  return c.side === "deletions" ? `旧代码${lines}（这次改动删掉或改写的部分）` : lines;
}

/** A comment's text for the agent: a suggestion block becomes an explicit "replace those lines with". */
function instruction(c: ReviewComment) {
  return splitSuggestions(c.text.trim())
    .map((p) => {
      if (p.kind === "text") return p.text;
      const f = fence(p.code);
      const what = p.code.trim() === "" ? "建议删掉上面这几行。" : "建议把上面这几行替换成：";
      return p.code.trim() === "" ? what : [what, `${f}${fenceLang(c.path)}`, p.code, f].join("\n");
    })
    .join("\n");
}

/** Comments in reading order: by file, then by line. */
export function sortComments(comments: ReviewComment[]) {
  return [...comments].sort((a, b) => a.path.localeCompare(b.path) || a.start - b.start || a.createdAt - b.createdAt);
}

/**
 * The comments as a prompt for a coding agent: where it is, then each file's
 * comments with the lines they are about quoted, so the agent can find them
 * even after the line numbers moved.
 */
export function commentsPrompt(worktree: string, comments: ReviewComment[]) {
  const sorted = sortComments(comments);
  const files = [...new Set(sorted.map((c) => c.path))];
  const out = [
    `请按下面的代码审阅意见修改代码：共 ${sorted.length} 条，涉及 ${files.length} 个文件。`,
    `工作区：${worktree}`,
    "行号是写评论时工作区文件里的行号；「旧代码」指改动前（HEAD）的版本。行号可能已经变了，以引用的代码为准。",
  ];
  let n = 0;
  for (const path of files) {
    out.push("", `## ${path}`);
    for (const c of sorted.filter((x) => x.path === path)) {
      n++;
      const code = c.code.replace(/\n$/, "");
      const f = fence(code);
      out.push("", `${n}. ${where(c)}：`, `${f}${fenceLang(path)}`, code, f, instruction(c));
    }
  }
  return `${out.join("\n")}\n`;
}
