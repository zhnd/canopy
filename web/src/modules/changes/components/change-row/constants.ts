import type { ChangeKind } from "@/api";

/** One-letter marks, git-style. Colour lives on the letter only. */
export const MARK: Record<ChangeKind, { letter: string; tone: string; label: string }> = {
  added: { letter: "A", tone: "text-git-add", label: "新增（已暂存）" },
  untracked: { letter: "U", tone: "text-git-add", label: "新文件" },
  modified: { letter: "M", tone: "text-git-mod", label: "修改" },
  type_changed: { letter: "T", tone: "text-git-mod", label: "类型变更" },
  renamed: { letter: "R", tone: "text-git-mod", label: "重命名" },
  copied: { letter: "C", tone: "text-git-mod", label: "复制" },
  deleted: { letter: "D", tone: "text-git-del", label: "删除" },
  conflicted: { letter: "!", tone: "text-git-del", label: "冲突" },
};
