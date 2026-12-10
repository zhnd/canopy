import { usePathname } from "next/navigation";

import { useNavigate } from "@/lib/state/location";
import { usePreferences } from "@/lib/state/preferences";
import { useSettingsStore } from "@/modules/settings/settings-store";
import { useLivePause } from "@/modules/workbench/live-pause-store";
import { useSideBar } from "@/modules/workbench/side-bar-store";

/** One action of the command palette (Quick Open with ">"). */
export type Command = {
  id: string;
  /** What it does, as the palette lists it. */
  label: string;
  /** Other words it is found by. */
  keywords?: string;
  /** Its own shortcut, shown beside it. */
  keys?: string;
  run: () => void;
};

/**
 * The command palette's actions (VS Code's ⌘⇧P, Tower's Quick Actions): views,
 * display toggles and the live-update pause, each found by name. Labels
 * follow the state they change ("暂停" or "继续"), so the list reads as what
 * a choice will do now.
 */
export function useCommands(): Command[] {
  const navigate = useNavigate();
  const pathname = usePathname();
  const prefs = {
    diffStyle: usePreferences((s) => s.diffStyle),
    diffIgnoreWhitespace: usePreferences((s) => s.diffIgnoreWhitespace),
    wrap: usePreferences((s) => s.wrap),
    blame: usePreferences((s) => s.blame),
    fileView: usePreferences((s) => s.fileView),
    set: usePreferences((s) => s.set),
    toggleWrap: usePreferences((s) => s.toggleWrap),
    toggleBlame: usePreferences((s) => s.toggleBlame),
  };
  const paused = useLivePause((s) => s.paused);
  const pause = useLivePause((s) => s.pause);
  const resume = useLivePause((s) => s.resume);
  const toggleSideBar = useSideBar((s) => s.toggle);
  const showSettings = useSettingsStore((s) => s.show);
  const view = (route: string) => () => {
    if (route !== pathname) navigate({}, route);
  };
  return [
    { id: "view-files", label: "转到：文件", keywords: "explorer files tree", keys: "⌘⇧E", run: view("/") },
    { id: "view-changes", label: "转到：改动", keywords: "changes review diff", keys: "⌃⇧G", run: view("/changes") },
    { id: "view-search", label: "转到：搜索内容", keywords: "search grep find", keys: "⌘⇧F", run: view("/search") },
    { id: "view-git", label: "转到：提交图", keywords: "git graph log history", run: view("/git") },
    {
      id: "live",
      label: paused ? "继续实时更新" : "暂停实时更新",
      keywords: "pause resume live updates",
      run: paused ? resume : pause,
    },
    {
      id: "diff-style",
      label: prefs.diffStyle === "split" ? "diff 改为上下合并" : "diff 改为左右对比",
      keywords: "diff split unified layout",
      keys: "M",
      run: () => prefs.set("diffStyle", prefs.diffStyle === "split" ? "unified" : "split"),
    },
    {
      id: "whitespace",
      label: prefs.diffIgnoreWhitespace ? "diff 显示空白变动" : "diff 忽略空白",
      keywords: "whitespace ignore -w",
      run: () => prefs.set("diffIgnoreWhitespace", !prefs.diffIgnoreWhitespace),
    },
    {
      id: "wrap",
      label: prefs.wrap ? "关闭自动换行" : "打开自动换行",
      keywords: "wrap",
      keys: "⌥Z",
      run: prefs.toggleWrap,
    },
    {
      id: "blame",
      label: prefs.blame ? "隐藏 blame" : "显示 blame",
      keywords: "blame annotate",
      keys: "⌥B",
      run: prefs.toggleBlame,
    },
    {
      id: "file-view",
      label: prefs.fileView === "tree" ? "改动文件按列表显示" : "改动文件按目录树显示",
      keywords: "list tree files",
      run: () => prefs.set("fileView", prefs.fileView === "tree" ? "list" : "tree"),
    },
    { id: "side-bar", label: "显示 / 隐藏侧栏", keywords: "sidebar", keys: "⌘B", run: toggleSideBar },
    {
      id: "settings",
      label: "打开设置",
      keywords: "settings preferences theme font",
      keys: "⌘,",
      run: () => showSettings(),
    },
  ];
}

/** Commands whose label or keywords hold every word of the query (any case). */
export function filterCommands(commands: Command[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return commands.filter((c) => {
    const hay = `${c.label} ${c.keywords ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
