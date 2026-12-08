import type { LogFilter } from "./api";

/** GitHub uses /commit/<sha>; GitLab, CNB and most others /-/commit/<sha>. */
function style(web: string) {
  return /\/\/(www\.)?github\.com\//.test(web) ? "" : "/-";
}

export function webCommitUrl(web: string, sha: string) {
  return `${web}${style(web)}/commit/${sha}`;
}

export function webFileUrl(web: string, sha: string, path: string) {
  return `${web}${style(web)}/blob/${sha}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function hostName(web: string) {
  try {
    const h = new URL(web).hostname;
    if (h.includes("github")) return "GitHub";
    if (h.includes("gitlab")) return "GitLab";
    if (h.includes("cnb.cool")) return "CNB";
    return h;
  } catch {
    return "远程仓库";
  }
}

/**
 * GitLens-style search: plain words match the message, `@name` / `author:`
 * the author, `file:` / `path:` a path, `#abc123` / `commit:` a commit id,
 * `branch:` one branch's history.
 */
export function parseLogQuery(q: string): LogFilter {
  const f: LogFilter = {};
  const words: string[] = [];
  for (const t of q.trim().split(/\s+/).filter(Boolean)) {
    const m = t.match(/^(author|file|path|commit|branch):(.+)$/i);
    if (t.startsWith("@") && t.length > 1) f.author = t.slice(1);
    else if (t.startsWith("#") && /^#[0-9a-f]{4,64}$/i.test(t)) f.sha = t.slice(1);
    else if (m) {
      const k = m[1].toLowerCase();
      if (k === "author") f.author = m[2];
      else if (k === "commit") f.sha = m[2];
      else if (k === "branch") f.branch = m[2];
      else f.path = m[2];
    } else words.push(t);
  }
  if (words.length) f.grep = words.join(" ");
  return f;
}

/** Branch page on the web host. */
export function webBranchUrl(web: string, branch: string) {
  return `${web}${style(web)}/tree/${branch.split("/").map(encodeURIComponent).join("/")}`;
}
