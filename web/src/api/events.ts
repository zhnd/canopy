// The live change stream of a worktree.

import { Channel } from "@tauri-apps/api/core";

import type { ChangeEvent } from "@/generated/ChangeEvent";

import { call } from "./client";

export const eventsApi = {
  /**
   * Send the worktree's changes to `onEvent` until the returned function is
   * called. Resolves once the app watches the worktree.
   */
  watch: async (worktree: string, onEvent: (ev: ChangeEvent) => void) => {
    const channel = new Channel<ChangeEvent>(onEvent);
    const id = await call<number>("watch", { worktree, on_event: channel });
    return () => void call("unwatch", { id });
  },
};
