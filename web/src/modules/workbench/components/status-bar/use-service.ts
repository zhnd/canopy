import { usePathname } from "next/navigation";

import { usePreferences } from "@/lib/state/preferences";
import { useDiffNav } from "@/modules/files/diff-nav-store";
import { useLineBlame } from "@/modules/files/line-blame-store";
import { useFileParams, useOpenFile } from "@/modules/files/navigation";
import { useOpenCommit } from "@/modules/git/navigation";

import { useNow, useTouches } from "../../activity";
import { useConnection } from "../../connection-store";
import { useLivePause } from "../../live-pause-store";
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
  const live = useConnection((s) => s.live);
  const diffAt = useDiffNav((s) => s.at);
  const diffTotal = useDiffNav((s) => s.total);
  const diffGo = useDiffNav((s) => s.go);
  const diffReady = useDiffNav((s) => s.ready);
  const ignoreWhitespace = usePreferences((s) => s.diffIgnoreWhitespace);
  const setPreference = usePreferences((s) => s.set);
  const toggleIgnoreWhitespace = () => setPreference("diffIgnoreWhitespace", !ignoreWhitespace);
  const paused = useLivePause((s) => s.paused);
  const pending = useLivePause((s) => s.pending.length);
  const pendingOther = useLivePause((s) => s.pendingOther);
  const pause = useLivePause((s) => s.pause);
  const resume = useLivePause((s) => s.resume);
  return {
    paused,
    pending,
    pendingOther,
    pause,
    resume,
    worktree,
    onOpen,
    onOpenCommit,
    file,
    touches,
    now,
    last,
    line,
    live,
    diffAt,
    diffTotal,
    diffGo,
    diffReady,
    ignoreWhitespace,
    toggleIgnoreWhitespace,
  };
}
