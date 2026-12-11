import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, api, keys } from "@/api";
import { askUser } from "@/lib/dialog";

import { draftKey, useDraftStore } from "./draft-store";

/** Wait this long after the last keystroke before auto-saving ("delay"). */
export const AUTO_SAVE_DELAY_MS = 1000;

/**
 * Write a file's edited text, as long as the disk still reads as `base` (the
 * text the edits started from). If the agent changed the file meanwhile, an
 * auto-save leaves it (the editor shows the file as changed on disk) and a
 * save by hand asks whether to overwrite. `typedSince` tells, once written,
 * whether the editor now holds more than `text`.
 */
export async function saveDraft(
  qc: QueryClient,
  worktree: string,
  path: string,
  text: string,
  /** `null`: overwrite whatever the disk holds. */
  base: string | null,
  { auto, typedSince }: { auto: boolean; typedSince: () => boolean },
): Promise<"saved" | "changed" | "failed"> {
  const name = path.split("/").pop();
  const write = async (expected: string | null) => {
    await api.writeFile(worktree, path, text, expected);
    useDraftStore.getState().saved(draftKey(worktree, path), text, typedSince());
    const size = new TextEncoder().encode(text).length;
    qc.setQueryData(keys.file(worktree, path), { kind: "text", size, content: text, lossy: false });
    return "saved" as const;
  };
  try {
    return await write(base);
  } catch (e) {
    if (!(e instanceof ApiError && e.code === "file_changed")) {
      toast.error(`无法保存 ${name}`, { description: e instanceof Error ? e.message : String(e) });
      return "failed";
    }
  }
  // read it again: the editor then shows it changed on disk
  void qc.invalidateQueries({ queryKey: keys.file(worktree, path) });
  if (auto) return "changed";
  const overwrite = await askUser(`${name} 在你编辑期间被改过（可能是 agent）。要用你的版本覆盖它吗？`, {
    title: "文件已在磁盘上变更",
    kind: "warning",
    okLabel: "覆盖",
    cancelLabel: "取消",
  });
  if (!overwrite) return "changed";
  try {
    return await write(null);
  } catch (e) {
    toast.error(`无法保存 ${name}`, { description: e instanceof Error ? e.message : String(e) });
    return "failed";
  }
}
