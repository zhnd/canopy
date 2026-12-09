// The live change stream (server-sent events).

import { qs, token } from "./client";

export const eventsApi = {
  eventsUrl: (wt: string) => `/api/events?${qs({ wt, token: token() })}`,
};
