//! What a file read when it was marked reviewed, so that once the agent
//! changes it again the review can show only what changed since (GitHub's
//! "changed since last view"). Kept in the app's data folder, one file per
//! reviewed file, `snapshots/<worktree>/<path>.json` with both names hashed;
//! the repository is never written to.

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use canopy_core::fs::FileContent;
use canopy_core::git::FileDiff;
use serde::{Deserialize, Serialize};
use tauri::State;

use super::Core;
use crate::error::{CommandResult, blocking};
use crate::state::write_atomic;

/// Larger files are not kept: their review falls back to the diff against HEAD.
const MAX_BYTES: usize = 4 * 1024 * 1024;

/// Where the snapshots live.
pub struct Snapshots(pub PathBuf);

#[derive(Serialize, Deserialize)]
struct Snapshot {
    /// The reviewed file's root-relative path (the file name is only its hash).
    path: String,
    /// The file's text when reviewed; `None` when it did not exist (a deleted file).
    content: Option<String>,
    /// When it was reviewed, in milliseconds since the Unix epoch.
    at: f64,
}

/// FNV-1a: short, stable names for paths of any length and character.
fn hash(s: &str) -> String {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for b in s.bytes() {
        h ^= u64::from(b);
        h = h.wrapping_mul(0x100_0000_01b3);
    }
    format!("{h:016x}")
}

impl Snapshots {
    fn worktree_dir(&self, worktree: &str) -> PathBuf {
        self.0.join(hash(worktree))
    }

    fn file(&self, worktree: &str, path: &str) -> PathBuf {
        self.worktree_dir(worktree)
            .join(format!("{}.json", hash(path)))
    }
}

/// The snapshot in `file` if it is `path`'s.
fn load(file: &Path, path: &str) -> Option<Snapshot> {
    let text = std::fs::read_to_string(file).ok()?;
    let snap: Snapshot = serde_json::from_str(&text).ok()?;
    // two paths with the same hash: not this file's
    (snap.path == path).then_some(snap)
}

fn remove(path: &Path) -> std::io::Result<()> {
    match std::fs::remove_file(path) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

/// Keep what the file reads now (`None`: it does not exist).
#[tauri::command(rename_all = "snake_case")]
pub async fn snapshot_save(
    snapshots: State<'_, Snapshots>,
    worktree: String,
    path: String,
    content: Option<String>,
) -> CommandResult<()> {
    let file = snapshots.file(&worktree, &path);
    blocking(move || {
        if content.as_ref().is_some_and(|c| c.len() > MAX_BYTES) {
            return Ok(remove(&file)?);
        }
        let at = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0.0, |d| d.as_millis() as f64);
        let json = serde_json::to_string(&Snapshot { path, content, at })
            .map_err(std::io::Error::other)?;
        Ok(write_atomic(&file, &json)?)
    })
    .await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn snapshot_drop(
    snapshots: State<'_, Snapshots>,
    worktree: String,
    path: String,
) -> CommandResult<()> {
    let file = snapshots.file(&worktree, &path);
    blocking(move || Ok(remove(&file)?)).await
}

/// Forget every snapshot of a worktree.
#[tauri::command(rename_all = "snake_case")]
pub async fn snapshot_drop_worktree(
    snapshots: State<'_, Snapshots>,
    worktree: String,
) -> CommandResult<()> {
    let dir = snapshots.worktree_dir(&worktree);
    blocking(move || match std::fs::remove_dir_all(&dir) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.into()),
        _ => Ok(()),
    })
    .await
}

/// The file reviewed earlier against the working tree now.
#[derive(Serialize, ts_rs::TS)]
#[ts(export)]
pub struct SinceReview {
    /// When the file was reviewed, in milliseconds since the Unix epoch.
    at: f64,
    diff: FileDiff,
    /// The file reads again as it did when reviewed (an edit undone).
    unchanged: bool,
}

/// What changed in a file since it was reviewed; `None` when no snapshot was kept.
#[tauri::command(rename_all = "snake_case")]
pub async fn diff_since_review(
    core: Core<'_>,
    snapshots: State<'_, Snapshots>,
    worktree: String,
    path: String,
) -> CommandResult<Option<SinceReview>> {
    let file = snapshots.file(&worktree, &path);
    let c = Arc::clone(&core);
    blocking(move || {
        let Some(snap) = load(&file, &path) else {
            return Ok(None);
        };
        let root = c.authorize(&worktree)?;
        let diff = c.diff_against(&root, &path, snap.content.clone())?;
        let now = match &diff.new {
            Some(FileContent::Text { content, .. }) => Some(Some(content.as_str())),
            Some(_) => None,
            None => Some(None),
        };
        let unchanged = now == Some(snap.content.as_deref());
        Ok(Some(SinceReview {
            at: snap.at,
            diff,
            unchanged,
        }))
    })
    .await
}

/// Which of `paths` read otherwise than when they were reviewed. After a time
/// nobody watched the worktree (another worktree's tab was shown, the app was
/// closed), the change stream could not say which reviewed files the agent
/// changed meanwhile: the page asks here, so that only those marks turn into
/// "changed since reviewed". A path without a snapshot is left out; one that
/// cannot be read as text is reported, to be looked at again.
#[tauri::command(rename_all = "snake_case")]
pub async fn snapshots_changed(
    core: Core<'_>,
    snapshots: State<'_, Snapshots>,
    worktree: String,
    paths: Vec<String>,
) -> CommandResult<Vec<String>> {
    let files: Vec<(String, PathBuf)> = paths
        .into_iter()
        .map(|p| {
            let file = snapshots.file(&worktree, &p);
            (p, file)
        })
        .collect();
    let c = Arc::clone(&core);
    blocking(move || {
        let root = c.authorize(&worktree)?;
        Ok(files
            .into_iter()
            .filter(|(path, file)| {
                let Some(snap) = load(file, path) else {
                    return false;
                };
                let now = match c.read_file(&root, path) {
                    Ok(FileContent::Text { content, .. }) => Some(content),
                    Err(canopy_core::Error::NotFound(_)) => None,
                    _ => return true,
                };
                now != snap.content
            })
            .map(|(path, _)| path)
            .collect())
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::hash;

    #[test]
    fn hash_is_stable() {
        // file names on disk depend on it: it must never change
        assert_eq!(hash(""), "cbf29ce484222325");
        assert_eq!(hash("a"), "af63dc4c8601ec8c");
    }
}
