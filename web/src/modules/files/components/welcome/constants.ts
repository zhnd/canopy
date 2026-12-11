import type { ChangeKind } from "@/api";

/** `git`: only in a repository (a plain folder has no diffs or blame). */
export const SHORTCUTS: { keys: string[]; label: string; git?: boolean }[] = [
  { keys: ["⌘", "P"], label: "按文件名打开，name:42 直接到第 42 行" },
  { keys: ["⌃", "G"], label: "跳到当前文件的某一行" },
  { keys: ["⌘", "⇧", "F"], label: "搜索所有文件的内容" },
  { keys: ["⌘", "F"], label: "在当前文件里查找" },
  { keys: ["⌘", "点击"], label: "跳到定义，或打开 import 的文件" },
  { keys: ["F7"], label: "diff 里跳到下一处改动（⇧F7 上一处）", git: true },
  { keys: ["⌥", "Z"], label: "切换自动换行" },
  { keys: ["⌥", "B"], label: "显示逐行追溯（每段代码是谁、何时改的）", git: true },
  { keys: ["⌘", "B"], label: "显示或隐藏侧栏" },
];

export const LETTER: Record<ChangeKind, [string, string]> = {
  added: ["A", "text-git-add"],
  untracked: ["U", "text-git-add"],
  modified: ["M", "text-git-mod"],
  type_changed: ["T", "text-git-mod"],
  renamed: ["R", "text-git-mod"],
  copied: ["C", "text-git-mod"],
  deleted: ["D", "text-git-del"],
  conflicted: ["!", "text-git-del"],
};
