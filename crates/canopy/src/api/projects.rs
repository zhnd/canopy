//! Projects and their worktrees. The server keeps no list: the page sends the
//! paths from its own (IndexedDB) list and the server checks them.

use std::path::PathBuf;

use axum::extract::{Query, State};
use axum::routing::get;
use axum::{Json, Router};
use serde::Deserialize;

use super::{AppState, blocking};
use crate::error::ApiResult;

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/project", get(project))
        .route("/worktrees", get(worktrees))
}

#[derive(Deserialize)]
struct ProjectQuery {
    path: PathBuf,
}

/// The project at a path: 404 when the folder is gone or not a git repository.
async fn project(
    State(c): State<AppState>,
    Query(q): Query<ProjectQuery>,
) -> ApiResult<Json<canopy_core::projects::Project>> {
    let path = expand_tilde(q.path);
    Ok(Json(blocking(move || c.project(&path)).await?))
}

#[derive(Deserialize)]
struct WorktreesQuery {
    /// The project's path.
    project: PathBuf,
}

async fn worktrees(
    State(c): State<AppState>,
    Query(q): Query<WorktreesQuery>,
) -> ApiResult<Json<Vec<canopy_core::worktree::Worktree>>> {
    Ok(Json(blocking(move || c.worktrees(&q.project)).await?))
}

/// `~/code/app` -> `$HOME/code/app`, as typed in the UI.
fn expand_tilde(path: PathBuf) -> PathBuf {
    match (path.strip_prefix("~"), dirs::home_dir()) {
        (Ok(rest), Some(home)) => home.join(rest),
        _ => path,
    }
}
