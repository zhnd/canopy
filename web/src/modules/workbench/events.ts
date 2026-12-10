"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api, type ChangeEvent, keys } from "@/api";
import { useReviewedStore } from "@/modules/changes/reviewed-store";
import { recordTouches } from "./activity";
import { useConnection } from "./connection-store";
import { useLivePause } from "./live-pause-store";

/**
 * Subscribe to the worktree's change stream and invalidate exactly the
 * queries an event can affect. Only *active* queries refetch, so a change to a
 * file you are not looking at costs one small `changes` request.
 */
export function useWorktreeEvents(worktree: string | null) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!worktree) return;
    const { setLive } = useConnection.getState();
    setLive(true);
    let es: EventSource;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    // Changes the stream did not name one by one may touch any reviewed file.
    const staleReviewed = () => useReviewedStore.getState().staleAll(worktree);
    // While the reader paused updates, note what changed instead of refreshing it.
    const held = (paths: string[] | null) => {
      const pause = useLivePause.getState();
      if (!pause.paused) return false;
      pause.note(paths);
      return true;
    };

    const invalidateAll = () => {
      staleReviewed();
      if (held(null)) return;
      for (const k of ["paths", "file", "changes", "diff", "search"]) {
        qc.invalidateQueries({ queryKey: [k, worktree] });
      }
    };

    // Resuming refreshes everything of this worktree that was held back; only active queries refetch.
    const unsubscribePause = useLivePause.subscribe((s, prev) => {
      if (prev.paused && !s.paused && (prev.pending.length > 0 || prev.pendingOther)) {
        qc.invalidateQueries({ predicate: (q) => q.queryKey[1] === worktree });
      }
    });

    // EventSource reconnects by itself; after a gap we may have missed events.
    // The first "ready" is just the initial connect: data is already fresh.
    let connected = false;

    const connect = () => {
      es = new EventSource(api.eventsUrl(worktree));
      es.onerror = () => {
        setLive(false);
        // The browser retries a dropped stream but not a refused one (the dev
        // proxy answers 500 while the server restarts): retry ourselves.
        if (es.readyState !== EventSource.CLOSED) return;
        retry = setTimeout(() => {
          if (!stopped) connect();
        }, 3_000);
      };

      es.addEventListener("change", (msg) => {
        const ev: ChangeEvent = JSON.parse((msg as MessageEvent).data);
        if (ev.scope === "resync" || ev.paths === null) return invalidateAll();

        if (ev.scope === "git") {
          if (held(null)) return;
          // commit / add / checkout: status and HEAD-side of diffs move
          qc.invalidateQueries({ queryKey: keys.changes(worktree) });
          qc.invalidateQueries({ queryKey: ["diff", worktree] });
          // new commits / moved refs
          qc.invalidateQueries({ queryKey: ["log", worktree] });
          qc.invalidateQueries({ queryKey: ["compare", worktree] });
          qc.invalidateQueries({ queryKey: ["forkPoint", worktree] });
          qc.invalidateQueries({ queryKey: ["repo", worktree] }); // ahead / behind upstream
          for (const k of ["branches", "remoteBranches", "tags", "stashes", "contributors"]) {
            qc.invalidateQueries({ queryKey: [k, worktree] });
          }
          qc.invalidateQueries({ queryKey: ["lineHistory", worktree] });
          qc.invalidateQueries({ queryKey: ["fileHistory", worktree] });
          qc.invalidateQueries({ queryKey: ["blame", worktree] });
          return;
        }

        recordTouches(worktree, ev.paths);
        useReviewedStore.getState().stalePaths(worktree, ev.paths);
        if (held(ev.paths)) return;
        qc.invalidateQueries({ queryKey: ["compare", worktree] }); // worktree side of a compare moved
        qc.invalidateQueries({ queryKey: keys.changes(worktree) });
        qc.invalidateQueries({ queryKey: keys.paths(worktree) }); // server-cached unless files appeared/vanished
        qc.invalidateQueries({ queryKey: ["search", worktree] });
        for (const p of ev.paths) {
          qc.invalidateQueries({ queryKey: keys.file(worktree, p) });
          qc.invalidateQueries({ queryKey: keys.diff(worktree, p) });
          qc.invalidateQueries({ queryKey: keys.blame(worktree, p) });
        }
      });

      es.addEventListener("ready", () => {
        setLive(true);
        // anything may have changed in the gap, git included; only active queries refetch
        if (connected) {
          staleReviewed();
          if (!held(null)) qc.invalidateQueries();
        }
        connected = true;
      });
    };
    connect();

    return () => {
      stopped = true;
      unsubscribePause();
      useLivePause.getState().reset();
      clearTimeout(retry);
      es.close();
      setLive(true);
    };
  }, [worktree, qc]);
}
