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
