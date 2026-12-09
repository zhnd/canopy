# Canopy Server Agent Guide

## Scope

- This file covers the Rust server under `crates/`; shared rules (commands, product invariants, verification, commits) are in the root [`AGENTS.md`](../AGENTS.md).

## Layout And Modules

Two crates, one direction: `canopy` (the binary: HTTP) depends on `canopy-core` (the library: worktrees, files, search, git, watching); `canopy-core` never depends on `canopy`.

| Path | Holds |
|---|---|
| `canopy/src/main.rs` | flags, the listener (or the one passed in by watchexec), the token decision; nothing else |
| `canopy/src/server/` | `mod.rs` assembles the app (`/api`, the embedded UI, compression, the guard) and serves it; `security.rs` the Host / token guard; `assets.rs` the embedded `web/out` |
| `canopy/src/api/` | `mod.rs` composes the areas into the router (with or without the timeout) and holds what every area shares: `AppState`, `blocking`, the `WorktreeQuery` / `WorktreePathQuery` query types. One file per area (`projects`, `files`, `search`, `git`, `events`, `system`) |
| `canopy/src/error.rs` | `ApiError`: how a `canopy_core::Error` becomes an HTTP status and JSON |
| `canopy/src/picker.rs` | the OS folder dialog and "reveal in Finder" |
| `canopy-core/src/lib.rs` | the `Canopy` facade the API calls: resolving projects, `authorize`, watches and their caches |
| `canopy-core/src/<domain>.rs` or `<domain>/` | one module per domain (`fs`, `git`, `pathlist`, `paths`, `search`, `watch`, `worktree`, `history/`, ...) |

**`canopy-core` stays plain:** synchronous, no axum / tokio / HTTP types, results as `canopy_core::Result`. `canopy` calls it only inside `blocking(...)` (`spawn_blocking`).

**An API area file** (`api/<area>.rs`):
- exports one `pub fn routes() -> Router<AppState>` listing its paths; `api/mod.rs` merges it into the timed group, or the untimed one for long-lived routes (`events`, `system`); `/git/*` is nested under `/git`;
- keeps its handlers and request-parameter structs private; a parameter type several areas use moves to `api/mod.rs` as `pub(crate)`;
- every handler with a worktree path authorizes first (`c.authorize(&p.worktree)`) and does its disk / git work in one `blocking(...)` closure;
- a response type that is not a core type is defined in the area file and derives `Serialize` and `ts_rs::TS` like the core ones.

**A domain that grows becomes a directory**, like `history/`: `mod.rs` keeps the types and helpers its files share and re-exports them (`pub use log::*;` ...), so callers keep writing `history::log(...)`. A helper one sibling file needs from another is `pub(super)`; crate-internal is `pub(crate)`; everything else is private by default. Tests sit at the bottom of the file whose code they test (`#[cfg(test)] mod tests`).

**Where code goes:** git, files and parsing in `canopy-core` (a function returning a typed, `Serialize` + `TS` struct); request parsing, authorization and the HTTP shape in `canopy/src/api`; process and server concerns in `main.rs` / `server/`.

## Structure Rules

- Plain routes sit under the 30-second `TimeoutLayer`; long-lived routes or routes waiting on the user (like `/events`, `/pick-folder`) go in the group of routes without a timeout.

## Access Control

- A request with a path must carry `worktree` and pass `Canopy::authorize` first (it must be an existing git worktree). The server keeps no project list: do not add one, the browser owns it.
- Relative paths always go through `paths::resolve` / `resolve_existing`; never join paths yourself.
- Hashes go through `check_sha` and ref names through `check_ref` before they reach git arguments (so a leading `-` is not read as an option, and `..` not as a range).
- Without a token only loopback `Host` headers are accepted (against DNS rebinding); with a token, `/api` requires it. The folder dialog and "reveal in Finder" are only available without a token.

## Git And Performance

- Run the git CLI with `GIT_OPTIONAL_LOCKS=0`; otherwise `git status` takes the agent's `index.lock`.
- gix's `rev_parse_single` needs the `revision` feature; if a gix upgrade does not build, try `cargo update -p gix` (the local index may be stale).
- Never scan the whole tree while holding a lock: notify's debouncer once scanned 1.1M files under a lock and froze the page. Cache expensive results with single-flight; watch files with the plain watcher and filter by `.gitignore` in the callback.
- SSE responses carry `Cache-Control: no-cache, no-transform`: without it a proxy may compress the stream and hold events in its buffer (the Next dev proxy did, and live updates silently stopped).
- Design list endpoints for tens of thousands of items: filter and cap on the server and return the total (`Listing<T>`).

## Adding An Endpoint

- In order: the core function in its domain module; the handler and its route in the area file under `canopy/src/api/`; the request function on the web side (below).
- Every type a response carries derives `ts_rs::TS` with `#[ts(export)]` (request-side types the UI builds, too); run `pnpm generate-types` and commit `web/src/generated`. Keep serde attributes the source of truth: ts-rs follows `flatten`, `tag` and `rename_all`.
- Update the front end too: the request function in its area's file under `web/src/api/` and the query key in `web/src/api/keys.ts`; if the data changes with files or git, invalidate it in `web/src/modules/workbench/events.ts`.
- Add a row to the API table in `docs/ARCHITECTURE.md`.
