"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { recordTouches } from "./activity";
import { api, type ChangeEvent, keys } from "./api";
import { useConnection } from "./state/connection";
import { reregisterProjects } from "./state/projects";

/**
 * Subscribe to the worktree's change stream and invalidate exactly the
 * queries an event can affect. Only *active* queries refetch, so a change to a
 * file you are not looking at costs one small `changes` request.
 */
export function useWorktreeEvents(wt: string | null) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!wt) return;
    const { setLive } = useConnection.getState();
    setLive(true);
    let es: EventSource;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const invalidateAll = () => {
      for (const k of ["paths", "file", "changes", "diff", "search"]) {
        qc.invalidateQueries({ queryKey: [k, wt] });
      }
    };

    // EventSource reconnects by itself; after a gap we may have missed events.
    // The first "ready" is just the initial connect: data is already fresh.
    let connected = false;

    const connect = () => {
      es = new EventSource(api.eventsUrl(wt));
      es.onerror = () => {
        setLive(false);
        // The browser retries a dropped stream but not a refused one: the
        // daemon restarted and forgot the projects. Register them, then retry.
        if (es.readyState !== EventSource.CLOSED) return;
        retry = setTimeout(async () => {
          const list = await reregisterProjects().catch(() => null);
          if (list) qc.setQueryData(keys.projects, list);
          if (!stopped) connect();
        }, 3_000);
      };

      es.addEventListener("change", (msg) => {
        const ev: ChangeEvent = JSON.parse((msg as MessageEvent).data);
        if (ev.scope === "resync" || ev.paths === null) return invalidateAll();

        if (ev.scope === "git") {
          // commit / add / checkout: status and HEAD-side of diffs move
          qc.invalidateQueries({ queryKey: keys.changes(wt) });
          qc.invalidateQueries({ queryKey: ["diff", wt] });
          // new commits / moved refs
          qc.invalidateQueries({ queryKey: ["log", wt] });
          qc.invalidateQueries({ queryKey: ["compare", wt] });
          qc.invalidateQueries({ queryKey: ["repo", wt] }); // ahead / behind upstream
          for (const k of ["branches", "remoteBranches", "tags", "stashes", "contributors"]) {
            qc.invalidateQueries({ queryKey: [k, wt] });
          }
          qc.invalidateQueries({ queryKey: ["lineHistory", wt] });
          qc.invalidateQueries({ queryKey: ["fileHistory", wt] });
          qc.invalidateQueries({ queryKey: ["blame", wt] });
          return;
        }

        recordTouches(wt, ev.paths);
        qc.invalidateQueries({ queryKey: ["compare", wt] }); // worktree side of a compare moved
        qc.invalidateQueries({ queryKey: keys.changes(wt) });
        qc.invalidateQueries({ queryKey: keys.paths(wt) }); // server-cached unless files appeared/vanished
        qc.invalidateQueries({ queryKey: ["search", wt] });
        for (const p of ev.paths) {
          qc.invalidateQueries({ queryKey: keys.file(wt, p) });
          qc.invalidateQueries({ queryKey: keys.diff(wt, p) });
          qc.invalidateQueries({ queryKey: keys.blame(wt, p) });
        }
      });

      es.addEventListener("ready", () => {
        setLive(true);
        // anything may have changed in the gap, git included; only active queries refetch
        if (connected) qc.invalidateQueries();
        connected = true;
      });
    };
    connect();

    return () => {
      stopped = true;
      clearTimeout(retry);
      es.close();
      setLive(true);
    };
  }, [wt, qc]);
}
