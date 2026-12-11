import { toast } from "sonner";

import { api } from "@/api";

import { MenuItem } from "../menu-item";
import { MenuSep } from "../menu-sep";
import { clean, copy } from "./libs";
import type { Props } from "./types";
import { useService } from "./use-service";

/** Right-click menu, mirroring VS Code's explorer context menu. */
export function ExplorerMenu({ item, ctx, worktree, changed, actions, edits }: Props) {
  const { editor } = useService();
  const path = clean(item.path);
  const isDir = item.kind === "directory";
  const abs = `${worktree}/${path}`;
  const dir = isDir ? path : path.split("/").slice(0, -1).join("/");
  const run = (fn: () => void) => () => {
    ctx.close({ restoreFocus: false });
    fn();
  };

  return (
    <div
      role="menu"
      aria-label={item.name}
      className="min-w-52 rounded-lg border bg-popover p-1 text-[13px] text-popover-foreground shadow-lg"
    >
      {!isDir && <MenuItem onSelect={run(() => actions.open(path))}>打开</MenuItem>}
      {!isDir && <MenuItem onSelect={run(() => actions.pin(path))}>保持打开</MenuItem>}
      {!isDir && changed.has(path) && <MenuItem onSelect={run(() => actions.openDiff(path))}>查看改动</MenuItem>}
      <MenuItem onSelect={run(() => edits.newFile(dir))}>新建文件…</MenuItem>
      <MenuItem onSelect={run(() => edits.newFolder(dir))}>新建文件夹…</MenuItem>
      <MenuSep />
      <MenuItem onSelect={run(() => actions.findInFolder(dir))}>在{isDir ? "文件夹" : "所在文件夹"}中查找…</MenuItem>
      <MenuSep />
      <MenuItem onSelect={run(() => copy(abs, "已复制路径"))}>复制路径</MenuItem>
      <MenuItem onSelect={run(() => copy(path, "已复制相对路径"))}>复制相对路径</MenuItem>
      <MenuSep />
      <MenuItem
        onSelect={run(() => {
          api.reveal(worktree, path).catch((e) => toast.error("无法在 Finder 中显示", { description: e.message }));
        })}
      >
        在 Finder 中显示
      </MenuItem>
      {editor && <MenuItem onSelect={run(() => editor.open(abs))}>{editor.label}</MenuItem>}
      <MenuSep />
      <MenuItem onSelect={run(() => edits.rename(path))}>
        重命名…<span className="ml-auto pl-4 text-[11px] text-muted-foreground">F2</span>
      </MenuItem>
      <MenuItem onSelect={run(() => edits.trash(path))}>
        删除<span className="ml-auto pl-4 text-[11px] text-muted-foreground">⌘⌫</span>
      </MenuItem>
    </div>
  );
}
