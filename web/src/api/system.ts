// The machine the server runs on: the folder dialog, "reveal in Finder".

import { request } from "./client";

export const systemApi = {
  /** Opens the OS folder dialog on the server's machine; `path: null` = cancelled. */
  pickFolder: () => request<{ path: string | null }>("/pick-folder", { method: "POST" }),
  /** Select the file in Finder / the OS file manager (local server only). */
  reveal: (worktree: string, path: string) =>
    request<void>("/reveal", { method: "POST", body: JSON.stringify({ worktree, path }) }),
};
