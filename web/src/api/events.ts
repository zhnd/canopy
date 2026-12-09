// The live change stream (server-sent events).

import { qs, token } from "./client";

export const eventsApi = {
  eventsUrl: (worktree: string) => `/api/events?${qs({ worktree, token: token() })}`,
};
