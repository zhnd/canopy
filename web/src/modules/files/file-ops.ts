import { toast } from "sonner";
import { api } from "@/api";
import { askUser } from "@/lib/dialog";
import { useLocationStore, useNavigate } from "@/lib/state/location";

import { draftKey, useDraftStore } from "./draft-store";
import { useEditorStore } from "./editor-store";
import { isUnder, movedPath } from "./libs";
import { useOpenFile } from "./navigation";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const nameOf = (path: string) => path.split("/").pop() ?? path;

/**
 * The file tree's changes to the worktree: create, rename or move, and move
 * to the trash. Each runs the command, then keeps what refers to the paths in
 * step (editor tabs, unsaved edits, the open file); the file tree and every
 * view update from the change stream. Each resolves `false` when it did not
 * happen (refused, failed, or not confirmed), after saying why.
 */
export function useFileOps(worktree: string) {
  const navigate = useNavigate();
  const openFile = useOpenFile();

  const create = async (path: string, kind: "file" | "dir") => {
    try {
      await (kind === "dir" ? api.createDir(worktree, path) : api.createFile(worktree, path));
    } catch (e) {
      toast.error(`无法新建${kind === "dir" ? "文件夹" : "文件"} ${nameOf(path)}`, { description: message(e) });
      return false;
    }
    if (kind === "file") {
      useDraftStore.setState({ focusNext: draftKey(worktree, path) });
      openFile(path);
      useEditorStore.getState().pin(worktree, path);
    }
    return true;
  };

  const rename = async (from: string, to: string) => {
    try {
      await api.renamePath(worktree, from, to);
    } catch (e) {
      toast.error(`无法重命名 ${nameOf(from)}`, { description: message(e) });
      return false;
    }
    useDraftStore.getState().movePath(worktree, from, to);
    useEditorStore.getState().movePath(worktree, from, to);
    const open = useLocationStore.getState().params.path;
    if (open && isUnder(open, from)) navigate({ path: movedPath(open, from, to) });
    return true;
  };

  const trash = async (paths: string[]) => {
    // a path inside another one goes with it
    const roots = paths.filter((p) => !paths.some((q) => q !== p && isUnder(p, q)));
    if (!roots.length) return false;
    const drafts = useDraftStore.getState().drafts;
    const prefix = draftKey(worktree, "");
    const unsaved = Object.keys(drafts).some(
      (k) => k.startsWith(prefix) && roots.some((p) => isUnder(k.slice(prefix.length), p)),
    );
    const what = roots.length === 1 ? `“${nameOf(roots[0])}”` : `这 ${roots.length} 项`;
    const ok = await askUser(
      `${what}会被移到废纸篓，可以从废纸篓放回。${unsaved ? "\n其中有未保存的修改，会一起丢失。" : ""}`,
      { title: `删除${what}？`, kind: "warning", okLabel: "移到废纸篓", cancelLabel: "取消" },
    );
    if (!ok) return false;
    try {
      await api.trashPaths(worktree, roots);
    } catch (e) {
      toast.error("无法移到废纸篓", { description: message(e) });
      return false;
    }
    useDraftStore.getState().dropPaths(worktree, roots);
    useEditorStore.getState().dropPaths(worktree, roots);
    const open = useLocationStore.getState().params.path;
    if (open && roots.some((p) => isUnder(open, p))) {
      navigate({ path: null, line: null, oldPath: null, diff: null, source: null });
    }
    return true;
  };

  return { create, rename, trash };
}
