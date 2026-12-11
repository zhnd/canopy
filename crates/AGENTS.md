# Canopy Rust Agent Guide

## Scope

- This file covers the Rust app under `crates/`; shared rules (commands, product invariants, verification, commits) are in the root [`AGENTS.md`](../AGENTS.md).

## Layout And Modules

Two crates, one direction: `canopy` (the Tauri app: commands, windows, saved state) depends on `canopy-core` (the library: worktrees, files, search, git, watching); `canopy-core` never depends on `canopy`.

| Path | Holds |
|---|---|
| `canopy/src/main.rs` | the Tauri builder: plugins, managed state, the `canopy` scheme, page-load and window hooks, every command in `generate_handler!`; nothing else |
| `canopy/src/commands/` | one file per area (`files`, `review`, `search`, `git`, `watch`, `system`); `mod.rs` holds the `Core` state type every area uses |
| `canopy/src/error.rs` | `CommandError` (how a `canopy_core::Error` reaches the page: `kind`, `message`, `code`) and `blocking` |
| `canopy/src/raw.rs` | the `canopy://` scheme: a file's bytes for `<img>` and the PDF viewer |
| `canopy/src/state.rs` | the saved state: one JSON file per page store, delayed atomic writes |
| `canopy/src/windows.rs` | opening windows, the menu bar and its actions |
| `canopy/src/updates.rs` | updates: background check and download, install on restart or quit, the menu's check |
| `canopy/tauri.conf.json`, `capabilities/` | the app's configuration (bundle, CSP, updater endpoint and key) and what windows may call besides the app's commands |
| `canopy-core/src/lib.rs` | the `Canopy` facade the commands call: resolving projects, `authorize`, watches and their caches |
| `canopy-core/src/<domain>.rs` or `<domain>/` | one module per domain (`fs`, `git`, `pathlist`, `paths`, `search`, `watch`, `worktree`, `history/`, ...) |

**`canopy-core` stays plain:** synchronous, no Tauri / async types, results as `canopy_core::Result`. `canopy` calls it only inside `blocking(...)` (`spawn_blocking`).

**A command area file** (`commands/<area>.rs`):
- every command is `#[tauri::command(rename_all = "snake_case")]`, so the page passes arguments under their Rust names, like the generated types it reads;
- every command that touches the disk or runs git is `async` and does that work in one `blocking(...)` closure; a command with a worktree path authorizes first (`c.authorize(&worktree)`) inside it;
- it returns `CommandResult<T>`; a response type that is not a core type is defined in the area file and derives `Serialize` and `ts_rs::TS` like the core ones;
- state the area keeps (`Watches`, `Searches`, `Snapshots`) is defined there and registered with `manage` in `main.rs`.

**A domain that grows becomes a directory**, like `history/`: `mod.rs` keeps the types and helpers its files share and re-exports them (`pub use log::*;` ...), so callers keep writing `history::log(...)`. A helper one sibling file needs from another is `pub(super)`; crate-internal is `pub(crate)`; everything else is private by default. Tests sit at the bottom of the file whose code they test (`#[cfg(test)] mod tests`).

**Where code goes:** git, files and parsing in `canopy-core` (a function returning a typed, `Serialize` + `TS` struct); arguments, authorization and the command's shape in `canopy/src/commands`; windows, menus and app lifecycle in `main.rs` / `windows.rs`.

## Access Control

- A command with a path must take `worktree` and pass `Canopy::authorize` first (it must be an existing git worktree). The app keeps no list of allowed paths: the page's saved project list is the user's, not a permission.
- Relative paths always go through `paths::resolve` / `resolve_existing`; never join paths yourself.
- Hashes go through `check_sha` and ref names through `check_ref` before they reach git arguments (so a leading `-` is not read as an option, and `..` not as a range).
- The only files the app writes are its own, in the app data folder (`state/`, `snapshots/`); names that come from the page are checked (`state.rs` `valid_name`) or hashed (`review.rs`), never joined as given.
- What a window may call beyond the app's commands is in `capabilities/default.json`; add a plugin permission there only for what the page uses, with a scope where the plugin has one (the opener's URL schemes).

## Git And Performance

- Run the git CLI with `GIT_OPTIONAL_LOCKS=0`; otherwise `git status` takes the agent's `index.lock`.
- gix's `rev_parse_single` needs the `revision` feature; if a gix upgrade does not build, try `cargo update -p gix` (the local index may be stale).
- Never scan the whole tree while holding a lock: notify's debouncer once scanned 1.1M files under a lock and froze the page. Cache expensive results with single-flight; watch files with the plain watcher and filter by `.gitignore` in the callback.
- A Channel's callbacks die with the page: a subscription must end when its webview loads a new page or closes (`Watches::drop_webview`, called from `main.rs`), or the watch it holds lives on.
- Design list commands for tens of thousands of items: filter and cap in Rust and return the total (`Listing<T>`).
- A large answer is serialized to JSON once and read by the page through Tauri's IPC scheme; keep answers to what the page shows (the path list of a million-file worktree is the largest, about 250ms end to end).

## Adding A Command

- In order: the core function in its domain module; the command in its area file under `canopy/src/commands/`, then in `generate_handler!` in `main.rs`; the call on the web side (below).
- Every type a command returns derives `ts_rs::TS` with `#[ts(export)]`; run `pnpm generate-types` and commit `web/src/generated`. Keep serde attributes the source of truth: ts-rs follows `flatten`, `tag` and `rename_all`.
- Update the front end too: the call in its area's file under `web/src/api/` (`call<T>("name", { ... })`) and the query key in `web/src/api/keys.ts`; if the data changes with files or git, invalidate it in `web/src/modules/workbench/events.ts`.
- Add a row to the command table in `docs/ARCHITECTURE.md`.
