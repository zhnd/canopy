# Canopy Agent Guide

## Scope

- This file covers the whole repository: rules shared by both halves. Rust server: [`crates/AGENTS.md`](crates/AGENTS.md). Web front end: [`web/AGENTS.md`](web/AGENTS.md). The file closest to what you edit wins; explicit requests from the user in the conversation override all of them.
- Write only `AGENTS.md`; do not add `CLAUDE.md` or `CLAUDE.local.md`. Claude Code (v2.1.277+, default "Project instructions" setting) reads the root `AGENTS.md` when there is no `CLAUDE.md`, and a subdirectory's `AGENTS.md` when it reads a file there; any `CLAUDE.md` or `CLAUDE.local.md` turns that off.
- Only what the code does not tell you belongs here: commands, constraints, pitfalls, decisions. Design, layout and API are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); usage is in [`README.md`](README.md).

## Commands

- Develop: `make dev-server` (Rust, :7878) and `make dev-web` (Next, :3000, `/api` proxied to :7878) in two terminals.
- Build: `make build` (the UI first, then the release binary that embeds it); run: `./target/release/canopy`.
- Check: `make check` (`cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `tsc --noEmit`); test: `make test`.

## Product Invariants

- **Read-only**: no endpoint changes a repository, and the UI never writes to one. Editing code is the agents' job.
- **Nothing on disk**: the server writes no files and keeps the project list in memory. Everything to remember lives in the browser's IndexedDB; the page registers the projects with the server again on load.
- **Huge repositories**: a million files, a hundred thousand commits, tens of thousands of branches and tags. Design and verify every list, walk and git call at that scale.

## Verification

- Before finishing, run `make check` and `make test` and read the whole output; do not grep it for "error" / "warning" (that once hid a `cargo fmt` failure).
- Verify against a large repository (around a million files), not only a small demo repository.
- To try a build, start a separate instance, e.g. `./target/release/canopy --bind 127.0.0.1:7979`, and register a repository with `POST /api/projects`. Do not stop or reuse an instance already running on the default port 7878.

## Docs And Commits

- When behavior changes, update `README.md` and `docs/ARCHITECTURE.md`. Docs are in English, written for someone new to the project: say what and why, avoid abbreviations and jargon.
- When the maintainer asks for a commit, commit straight to `main`; do not push unless asked.
- Commit messages: an imperative summary line, a blank line, then why and the main changes.
