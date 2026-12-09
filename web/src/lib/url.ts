"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** A query parameter's new value; `null` removes it. */
export type QueryChanges = Record<string, string | null | undefined>;

/**
 * The current URL with some query parameters changed, optionally on another
 * route: the Next.js docs' `createQueryString` pattern (useSearchParams), for
 * `<Link href>`, `router.push` and `router.replace`. Parameters not named
 * (the project `project`, the worktree `worktree`, ...) are kept.
 */
export function useUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return useCallback(
    (changes: QueryChanges, route: string = pathname) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [name, value] of Object.entries(changes)) {
        if (value == null || value === "") params.delete(name);
        else params.set(name, value);
      }
      const query = params.toString();
      return query ? `${route}?${query}` : route;
    },
    [pathname, searchParams],
  );
}
