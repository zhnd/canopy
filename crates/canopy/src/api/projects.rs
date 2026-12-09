//! Registered projects (an in-memory allow-list) and their worktrees.

use std::path::PathBuf;

use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::routing::{delete, get};
use axum::{Json, Router};
use serde::Deserialize;

use super::{AppState, blocking};
use crate::error::ApiResult;

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/projects", get(list_projects).post(add_project))
        .route("/projects/{id}", delete(remove_project))
        .route("/projects/{id}/worktrees", get(worktrees))
}

async fn list_projects(State(c): State<AppState>) -> Json<Vec<canopy_core::projects::Project>> {
    Json(c.projects())
}

#[derive(Deserialize)]
struct AddProject {
    path: PathBuf,
}

async fn add_project(
    State(c): State<AppState>,
    Json(body): Json<AddProject>,
) -> ApiResult<(StatusCode, Json<canopy_core::projects::Project>)> {
    let path = expand_tilde(body.path);
    let p = blocking(move || c.add_project(&path)).await?;
    Ok((StatusCode::CREATED, Json(p)))
}

/// `~/code/app` -> `$HOME/code/app`, as typed in the UI.
fn expand_tilde(path: PathBuf) -> PathBuf {
    match (path.strip_prefix("~"), dirs::home_dir()) {
        (Ok(rest), Some(home)) => home.join(rest),
        _ => path,
    }
}

async fn remove_project(
    State(c): State<AppState>,
    Path(id): Path<String>,
) -> ApiResult<StatusCode> {
    blocking(move || c.remove_project(&id)).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn worktrees(
    State(c): State<AppState>,
    Path(id): Path<String>,
) -> ApiResult<Json<Vec<canopy_core::worktree::Worktree>>> {
    Ok(Json(blocking(move || c.worktrees(&id)).await?))
}
