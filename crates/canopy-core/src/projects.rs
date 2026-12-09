//! Registered projects, kept in memory only.
//!
//! Canopy leaves nothing on disk: the browser keeps the project list (in
//! IndexedDB) and registers it again whenever the page loads, so the
//! daemon's list is just the allow-list for the current run.

use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use parking_lot::RwLock;
use serde::{Deserialize, Serialize};

use crate::Result;

#[derive(Debug, Clone, Serialize, Deserialize, ts_rs::TS)]
#[ts(export)]
pub struct Project {
    pub id: String,
    pub name: String,
    /// Canonical path of the main worktree (or the bare repo dir).
    pub path: PathBuf,
    pub added_at: u64,
}

#[derive(Default)]
pub struct ProjectStore {
    items: RwLock<Vec<Project>>,
}

impl ProjectStore {
    pub fn list(&self) -> Vec<Project> {
        self.items.read().clone()
    }

    pub fn get(&self, id: &str) -> Option<Project> {
        self.items.read().iter().find(|p| p.id == id).cloned()
    }

    /// Insert unless a project with the same path exists; returns the stored entry.
    pub fn add(&self, path: PathBuf) -> Result<Project> {
        let mut items = self.items.write();
        if let Some(p) = items.iter().find(|p| p.path == path) {
            return Ok(p.clone());
        }
        let project = Project {
            id: project_id(&path),
            name: path
                .file_name()
                .map(|n| n.to_string_lossy().trim_end_matches(".git").to_string())
                .unwrap_or_else(|| path.display().to_string()),
            path,
            added_at: SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0),
        };
        items.push(project.clone());
        Ok(project)
    }

    pub fn remove(&self, id: &str) -> Result<Option<Project>> {
        let mut items = self.items.write();
        let Some(idx) = items.iter().position(|p| p.id == id) else {
            return Ok(None);
        };
        Ok(Some(items.remove(idx)))
    }
}

/// Stable short id derived from the path (FNV-1a, so it survives toolchain upgrades).
fn project_id(path: &Path) -> String {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for b in path.as_os_str().as_encoded_bytes() {
        h ^= u64::from(*b);
        h = h.wrapping_mul(0x0000_0100_0000_01b3);
    }
    format!("{:012x}", h & 0xffff_ffff_ffff)
}
