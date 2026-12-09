# Canopy Server Agent Guide

## Scope

- This file covers the Rust server under `crates/`; shared rules (commands, product invariants, verification, commits) are in the root [`AGENTS.md`](../AGENTS.md).

## Structure Rules

- `canopy-core` stays synchronous and free of axum / HTTP types; `canopy` always calls it inside `spawn_blocking`.
- `canopy`: `main.rs` (flags, listener), `server/` (the app: `/api`, the embedded UI, compression, the access guard), `api/` one file per area (projects, files, search, git, events, system) holding its routes and handlers. `canopy-core`'s git history is `history/` (log, commit, compare, file history, repository views, blame).
- Plain routes sit under the 30-second `TimeoutLayer`; long-lived routes or routes waiting on the user (like `/events`, `/pick-folder`) go in the group of routes without a timeout.

## Access Control

- A request with a path must carry `wt` and pass `Canopy::authorize` (the allow-list of registered projects' worktrees) first.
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

- Every type a response carries derives `ts_rs::TS` with `#[ts(export)]` (request-side types the UI builds, too); run `pnpm generate-types` and commit `web/src/generated`. Keep serde attributes the source of truth: ts-rs follows `flatten`, `tag` and `rename_all`.
- Update the front end too: the request function in its area's file under `web/src/api/` and the query key in `web/src/api/keys.ts`; if the data changes with files or git, invalidate it in `web/src/modules/workbench/events.ts`.
- Add a row to the API table in `docs/ARCHITECTURE.md`.
