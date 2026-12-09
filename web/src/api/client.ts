// The HTTP client of the Canopy Rust API: the token (only when the server
// runs with --token), errors, and query strings.

const TOKEN_KEY = "canopy.token";

export function token(): string | null {
  if (typeof window === "undefined") return null;
  // First visit via the printed URL: move ?token= into storage and clean the URL.
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get("token");
  if (fromUrl) {
    localStorage.setItem(TOKEN_KEY, fromUrl);
    url.searchParams.delete("token");
    window.history.replaceState(null, "", url);
  }
  return localStorage.getItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** No JSON error body: the answer came from something in front of the server (the dev proxy), not from Canopy. */
    public unreachable = false,
    /** What the server says is wrong, when the page acts on it: `project_missing`, `worktree_missing`. */
    public code: string | null = null,
  ) {
    super(message);
  }
}

/**
 * Whether a request failed because the Canopy server could not be reached
 * (stopped, restarting, rebuilding), as opposed to the server refusing it:
 * a network error, or an answer without Canopy's JSON error body.
 */
export const isUnreachable = (e: unknown) => e instanceof TypeError || (e instanceof ApiError && e.unreachable);

/** `signal` comes from TanStack Query: leaving a view aborts its requests, so
 * nothing slow keeps one of the browser's 6 connections to this host busy. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const t = token();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(t ? { authorization: `Bearer ${t}` } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    // the server always answers errors as {"error": "...", "code": ...}
    const body: { error?: string; code?: string | null } | undefined = await res.json().catch(() => undefined);
    const error = body?.error;
    throw new ApiError(res.status, error ?? res.statusText, error === undefined, body?.code ?? null);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const qs = (params: Record<string, string | null | undefined>) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null) s.set(k, v);
  return s.toString();
};
