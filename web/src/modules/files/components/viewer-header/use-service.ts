import { useState } from "react";
import { toast } from "sonner";
import { useEditor } from "@/lib/editor-links";

import { usePreferences } from "@/lib/state/preferences";
import { useLineHistory, useShowFileHistory } from "@/modules/git/navigation";
import { useIsGit } from "@/modules/workbench/worktree";

import { useOpenFile, useRevealInExplorer } from "../../navigation";
import type { Props } from "./types";

export function useService({ path }: Props) {
  const reveal = useRevealInExplorer();
  const openFile = useOpenFile();
  const showFileHistory = useShowFileHistory();
  const lineHistory = useLineHistory();
  // a plain folder has no history or blame
  const git = useIsGit();
  const wrap = usePreferences((s) => s.wrap);
  const blame = usePreferences((s) => s.blame);
  const toggleWrap = usePreferences((s) => s.toggleWrap);
  const toggleBlame = usePreferences((s) => s.toggleBlame);
  const parts = path.split("/");
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(path);
    setCopied(true);
    toast.success("已复制相对路径", { description: path });
    setTimeout(() => setCopied(false), 1500);
  };
  const editor = useEditor();
  return {
    editor,
    git,
    reveal,
    openFile,
    showFileHistory,
    lineHistory,
    wrap,
    blame,
    toggleWrap,
    toggleBlame,
    parts,
    copied,
    copy,
  };
}
