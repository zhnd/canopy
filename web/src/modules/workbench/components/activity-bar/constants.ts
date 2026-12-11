import { FolderTree, GitCompareArrows, GitGraph, Search } from "lucide-react";
import type { ComponentType } from "react";

/** The views: one route each (app/(workbench)). */
export const VIEWS: { route: string; label: string; icon: ComponentType<{ className?: string }>; keys?: string[] }[] = [
  { route: "/", label: "文件", icon: FolderTree, keys: ["⌘", "⇧", "E"] },
  { route: "/changes", label: "改动", icon: GitCompareArrows, keys: ["⌃", "⇧", "G"] },
  { route: "/search", label: "搜索内容", icon: Search, keys: ["⌘", "⇧", "F"] },
  { route: "/git", label: "提交图与文件历史", icon: GitGraph, keys: ["⌘", "⇧", "H"] },
];
