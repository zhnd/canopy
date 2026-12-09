//! A project: a git repository the browser keeps in its list.
//!
//! The server keeps no list of its own. The page holds the user's projects
//! (in IndexedDB) and names a project or worktree path in every request; the
//! server checks it is a git repository or worktree and refuses it if not.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, ts_rs::TS)]
#[ts(export)]
pub struct Project {
    pub name: String,
    /// Canonical path of the main worktree (or the bare repo dir).
    pub path: PathBuf,
}

impl Project {
    pub fn at(path: PathBuf) -> Self {
        Self {
            name: path
                .file_name()
                .map(|n| n.to_string_lossy().trim_end_matches(".git").to_string())
                .unwrap_or_else(|| path.display().to_string()),
            path,
        }
    }
}
