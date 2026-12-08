//! Thin wrapper over the `git` binary.
//!
//! Used where git's own implementation is the fastest / most correct option:
//! `status` (fsmonitor + untracked cache) and `worktree list`. Object reads go
//! through gix instead, to avoid a process spawn per file.

use std::path::Path;
use std::process::{Command, Stdio};

use crate::{Error, Result};

pub fn run(cwd: &Path, args: &[&str]) -> Result<Vec<u8>> {
    let out = Command::new("git")
        .arg("-C")
        .arg(cwd)
        // read-only tool: never take index.lock, so we can't block the agent's git
        .env("GIT_OPTIONAL_LOCKS", "0")
        .args(["-c", "core.quotepath=off"])
        .args(args)
        .stdin(Stdio::null())
        .output()?;
    if !out.status.success() {
        let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(Error::Git(if msg.is_empty() {
            format!("git {} failed ({})", args.join(" "), out.status)
        } else {
            msg
        }));
    }
    Ok(out.stdout)
}

pub fn run_string(cwd: &Path, args: &[&str]) -> Result<String> {
    let bytes = run(cwd, args)?;
    Ok(String::from_utf8_lossy(&bytes).trim_end().to_string())
}
