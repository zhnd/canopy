import type { ChangeKind } from "@/api";

/** `git`: only in a repository (a plain folder has no diffs or blame). */
export const SHORTCUTS: { keys: string[]; label: string; git?: boolean }[] = [
  { keys: ["⌘", "P"], label: "按文件名打开，name:42 直接到第 42 行" },
  { keys: ["⌘", "⇧", "P"], label: "打开命令面板" },
  { keys: ["⌃", "G"], label: "跳到当前文件的某一行" },
  { keys: ["⌘", "⇧", "F"], label: "搜索所有文件的内容" },
  { keys: ["⌘", "F"], label: "在当前文件里查找" },
  { keys: ["⌘", "点击"], label: "跳到定义或 import 的文件（⌃- 返回，⌃⇧- 前进）" },
  { keys: ["R"], label: "改动视图：标为已阅并跳到下一个未阅文件", git: true },
  { keys: ["N", "P"], label: "改动视图：下一处 / 上一处改动（或 F7 / ⇧F7）", git: true },
  { keys: ["[", "]"], label: "改动视图：上一个 / 下一个改动文件（或 ⌥↑ / ⌥↓）", git: true },
  { keys: ["M"], label: "改动视图：切换左右 / 流式 / 上下对比布局", git: true },
  { keys: ["⌘", "⇧", "L"], label: "暂停或继续实时更新" },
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
