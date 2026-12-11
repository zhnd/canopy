import { toast } from "sonner";

import type { CommitFile } from "@/api";

import { AVATAR_HUES, NULL_OID } from "./constants";

/** Copy to the clipboard and confirm with a toast. */
export function copy(text: string, label: string) {
  navigator.clipboard.writeText(text).then(() => toast.success(label, { description: text }));
}

/** A colour derived from the name (author avatars). */
export function avatarColor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_HUES[h % AVATAR_HUES.length];
}

/** The message without its subject line. */
export function messageBody(message: string) {
  return message.split("\n").slice(1).join("\n").trim();
}

/** Lines added and deleted over a set of changed files. */
export function diffStats(files: CommitFile[]) {
  const add = files.reduce((n, f) => n + (f.additions ?? 0), 0);
  const del = files.reduce((n, f) => n + (f.deletions ?? 0), 0);
  return { add, del };
}

/** A blob id as the diff view takes it: null for git's all-zero id (no blob). */
export const blobId = (oid: string) => (NULL_OID.test(oid) ? null : oid);

/** Which ref a commit row shows first: the checked-out branch, then local branches, tags, remotes. */
const REF_ORDER: Record<string, number> = { head: 0, detached_head: 0, branch: 1, tag: 2, remote: 3 };

/** A commit's refs, the one a row shows first at the front. */
export function rankRefs<T extends { kind: string }>(refs: readonly T[]): T[] {
  return [...refs].sort((a, b) => (REF_ORDER[a.kind] ?? 9) - (REF_ORDER[b.kind] ?? 9));
}
