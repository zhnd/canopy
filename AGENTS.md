# Canopy Agent Guide

## Scope

- This file covers the whole repository: rules shared by both halves. Rust server: [`crates/AGENTS.md`](crates/AGENTS.md). Web front end: [`web/AGENTS.md`](web/AGENTS.md). The file closest to what you edit wins; explicit requests from the user in the conversation override all of them.
- Write only `AGENTS.md`; do not add `CLAUDE.md` or `CLAUDE.local.md`. Claude Code (v2.1.277+, default "Project instructions" setting) reads the root `AGENTS.md` when there is no `CLAUDE.md`, and a subdirectory's `AGENTS.md` when it reads a file there; any `CLAUDE.md` or `CLAUDE.local.md` turns that off.
- Only what the code does not tell you belongs here: commands, constraints, pitfalls, decisions. Design, layout and API are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); usage is in [`README.md`](README.md).

## Commands

- The repository is a pnpm workspace (root and `web`); run commands from the root. Install: `pnpm install`.
- Develop: `pnpm dev` runs the stack in `dekit.yaml` (needs `watchexec`) and attaches its console; it keeps running in the background after the console closes. The UI is at http://127.0.0.1:3300 and hot-reloads; the server on :7979 is rebuilt and restarted by watchexec when `crates/` change, and watchexec holds the port so the page stays connected. Ports: the server's in `dekit.yaml`, the UI's (`PORT`) and its proxy target in `web/.env.development`, which the dev script sources into the shell first because Next reads `PORT` before its own `.env` loading (`node --env-file` breaks: Next passes it to its child process through `NODE_OPTIONS`, where Node refuses it); keep them off 3000, 3100, 4000-4200 and 7878, which other local projects use.
- Build: `pnpm build` (the UI first, then the release binary that embeds it); run: `./target/release/canopy`.
- Check: `pnpm check` (`cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `biome check`, `tsc --noEmit`); format: `pnpm format` (rustfmt + Biome); test: `pnpm test`.
- API types: the front end's are generated from the Rust types with ts-rs into `web/src/generated` (do not edit them); `pnpm generate-types` regenerates them (it runs the export tests; the output folder and `number` for 64-bit integers are set in `.cargo/config.toml`).
- Git hooks: Lefthook (`lefthook.yml`), installed by `pnpm install`. Before a commit: Biome and rustfmt on the staged files (fixes re-staged), and the API types must match the Rust types; before a push: clippy and the TypeScript check. Run them by hand with `./node_modules/.bin/lefthook run pre-commit --all-files`. Hooks call `./node_modules/.bin/...` directly: `pnpm exec` may run `pnpm install` inside a commit.

## Product Invariants

- **Read-only**: no endpoint changes a repository, and the UI never writes to one. Editing code is the agents' job.
- **Nothing on disk, no server-side list**: the server writes no files and keeps no project list. The project list and everything else to remember live in the browser's IndexedDB; every request names its project or worktree path, and the server only checks it (404 when it is not a git repository or worktree). A browser sees only the projects it added itself.
- **Huge repositories**: a million files, a hundred thousand commits, tens of thousands of branches and tags. Design and verify every list, walk and git call at that scale.

## Verification

- Before finishing, run `pnpm check` and `pnpm test` and read the whole output; do not grep it for "error" / "warning" (that once hid a `cargo fmt` failure).
- Verify against a large repository (around a million files), not only a small demo repository.
- Try changes on the one dekit stack, kept running for the whole session (`pnpm exec dekit …`): `up` then `wait +autostart` if `ls` does not show it ready. After a change, read `logs server` / `logs web` for build errors and check http://127.0.0.1:3300; `restart server` if it needs a clean start. Do not start more instances or build a release binary to try a change. `pnpm build` is only for checking the embedded production build, on another port (`--bind 127.0.0.1:7980`).
- Do not stop or reuse an instance on the default port 7878. Stop only processes you started, by PID, never by name: other projects run Next dev servers on this machine too.

## Docs And Commits

- When behavior changes, update `README.md` and `docs/ARCHITECTURE.md`. Docs are in English, written for someone new to the project: say what and why, avoid abbreviations and jargon.
- When the maintainer asks for a commit, commit straight to `main`; do not push unless asked.
- Commit messages: an imperative summary line, a blank line, then why and the main changes.
