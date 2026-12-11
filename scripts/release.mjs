// Start a release: `pnpm release 0.2.0`.
//
// Sets the version (Cargo.toml's workspace version, which the app and its
// bundle take), commits it on main and tags it `v0.2.0`. Pushing the tag
// starts the release workflow (.github/workflows/release.yml), which builds
// the app and publishes it with its update.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, encoding: "utf8" }).trim();
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const version = process.argv[2]?.replace(/^v/, "");
if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) fail("usage: pnpm release <version>, e.g. 0.2.0");
if (run("git", "status", "--porcelain")) fail("commit or stash your changes first");
if (run("git", "branch", "--show-current") !== "main") fail("release from main");
const tag = `v${version}`;
if (run("git", "tag", "--list", tag)) fail(`${tag} exists already`);

const manifest = `${root}Cargo.toml`;
const text = readFileSync(manifest, "utf8");
const bumped = text.replace(/(\[workspace\.package\][^[]*?\nversion = )"[^"]*"/, `$1"${version}"`);
if (bumped === text) fail(`Cargo.toml already says ${version}, or has no [workspace.package] version`);
writeFileSync(manifest, bumped);
// Cargo.lock records the workspace's own versions too
run("cargo", "update", "--workspace", "--offline");

run("git", "add", "Cargo.toml", "Cargo.lock");
run("git", "commit", "-m", `Release ${tag}`, "-m", `Bump the version to ${version}; the tag starts the release workflow.`);
run("git", "tag", "-a", tag, "-m", `Canopy ${version}`);
console.log(`Tagged ${tag}. Start the release with:\n  git push origin main ${tag}`);
