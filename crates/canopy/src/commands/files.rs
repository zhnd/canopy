//! Projects, worktrees and a worktree's files: the path list, one directory,
//! one file, git status and a file's diff against HEAD.

use std::path::PathBuf;
use std::sync::Arc;

use canopy_core::projects::Project;
use canopy_core::worktree::Worktree;
use canopy_core::{fs, git, pathlist};

use super::Core;
use crate::error::{CommandResult, blocking};

/// The project at a path (any folder inside it): an error when the folder is
/// gone or not in a git repository. `~/` stands for the home folder, as typed.
#[tauri::command(rename_all = "snake_case")]
pub async fn project(core: Core<'_>, path: String) -> CommandResult<Project> {
    let c = Arc::clone(&core);
    let path = expand_tilde(PathBuf::from(path));
    blocking(move || c.project(&path)).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn worktrees(core: Core<'_>, project: String) -> CommandResult<Vec<Worktree>> {
    let c = Arc::clone(&core);
    blocking(move || c.worktrees(project.as_ref())).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn tree(
    core: Core<'_>,
    worktree: String,
    path: String,
) -> CommandResult<Vec<fs::DirEntry>> {
    let c = Arc::clone(&core);
    blocking(move || c.list_dir(&c.authorize(&worktree)?, &path)).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn paths(core: Core<'_>, worktree: String) -> CommandResult<Arc<pathlist::PathList>> {
    let c = Arc::clone(&core);
    blocking(move || c.all_paths(&c.authorize(&worktree)?)).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn file(
    core: Core<'_>,
    worktree: String,
    path: String,
) -> CommandResult<fs::FileContent> {
    let c = Arc::clone(&core);
    blocking(move || c.read_file(&c.authorize(&worktree)?, &path)).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn changes(core: Core<'_>, worktree: String) -> CommandResult<Arc<Vec<git::Change>>> {
    let c = Arc::clone(&core);
    blocking(move || c.changes(&c.authorize(&worktree)?)).await
}

/// The working tree's file against HEAD, with the lines that changed.
#[tauri::command(rename_all = "snake_case")]
pub async fn diff(
    core: Core<'_>,
    worktree: String,
    path: String,
    old_path: Option<String>,
) -> CommandResult<git::FileDiff> {
    let c = Arc::clone(&core);
    blocking(move || c.diff(&c.authorize(&worktree)?, &path, old_path.as_deref())).await
}

/// `~/code/app` -> `$HOME/code/app`.
fn expand_tilde(path: PathBuf) -> PathBuf {
    match (path.strip_prefix("~"), std::env::home_dir()) {
        (Ok(rest), Some(home)) => home.join(rest),
        _ => path,
    }
}
