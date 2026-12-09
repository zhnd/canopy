import { usePathname } from "next/navigation";

import { useLineBlame } from "@/modules/files/line-blame-store";
import { useFileParams, useOpenFile } from "@/modules/files/navigation";
import { useOpenCommit } from "@/modules/git/navigation";

import { useNow, useTouches } from "../../activity";
import { useWorktree } from "../../worktree";

export function useService() {
  const { worktree } = useWorktree();
  const onOpen = useOpenFile();
  const openCommit = useOpenCommit();
  const onOpenCommit = (sha: string) => openCommit(sha);
  // blame applies to the working file shown in the editor, as source
  const pathname = usePathname();
  const { path, lines, diff } = useFileParams();
  const file =
    path && !diff && (pathname === "/" || pathname === "/search") ? { path, line: lines?.start ?? null } : null;
  const touches = useTouches(worktree);
  const now = useNow(5_000);
  const last = touches[0];
  const hoverLine = useLineBlame((s) => s.hoverLine);
  const line = file ? (hoverLine ?? file.line) : null;
  return { worktree, onOpen, onOpenCommit, file, touches, now, last, line };
}
