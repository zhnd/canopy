"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { create } from "zustand";

import { useUrl } from "@/lib/url";

/**
 * The files view's URL: `path` (the open file), `line` (`10` or `10-20`),
 * `diff=1` (its change against HEAD), `oldPath` (its name before a rename).
 */
export function useFileParams() {
  const params = useSearchParams();
  const path = params.get("path");
  const lineParam = params.get("line");
  const oldPath = params.get("oldPath");
  const diff = params.get("diff") === "1";
  const lines = useMemo(() => {
    const [a, b] = (lineParam ?? "").split("-").map(Number);
    if (!Number.isInteger(a) || a < 1) return null;
    return { start: a, end: Number.isInteger(b) && b > a ? b : a };
  }, [lineParam]);
  return { path, lines, oldPath, diff };
}

/** A line range as the `line` parameter. */
export const lineParam = (r: { start: number; end: number } | null) =>
  r ? (r.end > r.start ? `${r.start}-${r.end}` : String(r.start)) : null;

/** What a file opening clears: the dialog and the other side of a diff. */
const CLOSE_DETAIL = { commit: null, detailPath: null, revision: null };

/** Where a file opens: the search view keeps its results beside the editor; anywhere else, the explorer. */
function useEditorRoute() {
  const pathname = usePathname();
  return pathname === "/search" ? "/search" : "/";
}

/** Open a file's source (at a line), as a history entry. */
export function useOpenFile() {
  const router = useRouter();
  const url = useUrl();
  const route = useEditorRoute();
  return useCallback(
    (path: string, line: number | null = null) =>
      router.push(url({ path, line: line ? String(line) : null, oldPath: null, diff: null, ...CLOSE_DETAIL }, route), {
        scroll: false,
      }),
    [router, url, route],
  );
}

/** Open a changed file's diff against HEAD, as a history entry. */
export function useOpenDiff() {
  const router = useRouter();
  const url = useUrl();
  const route = useEditorRoute();
  return useCallback(
    (path: string, oldPath: string | null = null) =>
      router.push(url({ path, oldPath: oldPath, diff: "1", line: null, ...CLOSE_DETAIL }, route), { scroll: false }),
    [router, url, route],
  );
}

type RevealStore = {
  /** The folder to reveal in the explorer; `n` makes asking twice for the same folder count. */
  target: { dir: string; n: number } | null;
  reveal: (dir: string) => void;
};

/** "Show this folder in the explorer" (breadcrumbs), read by the file tree. */
export const useRevealStore = create<RevealStore>()((set, get) => ({
  target: null,
  reveal: (dir) => set({ target: { dir, n: (get().target?.n ?? 0) + 1 } }),
}));

/** Reveal a folder in the explorer, switching to it. */
export function useRevealInExplorer() {
  const router = useRouter();
  const url = useUrl();
  const reveal = useRevealStore((s) => s.reveal);
  return useCallback(
    (dir: string) => {
      reveal(dir);
      router.replace(url({}, "/"), { scroll: false });
    },
    [router, url, reveal],
  );
}
