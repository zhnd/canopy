//! A worktree's files: the path list, one directory, one file, git status and
//! a file's diff against HEAD.

use std::sync::Arc;

use axum::extract::{Query, State};
use axum::routing::get;
use axum::{Json, Router};

use super::{AppState, Wt, WtPath, blocking};
use crate::error::ApiResult;

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/tree", get(tree))
        .route("/paths", get(all_paths))
        .route("/file", get(file))
        .route("/changes", get(changes))
        .route("/diff", get(diff))
}

async fn tree(
    State(c): State<AppState>,
    Query(q): Query<WtPath>,
) -> ApiResult<Json<Vec<canopy_core::fs::DirEntry>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.wt)?;
            c.list_dir(&root, &q.path)
        })
        .await?,
    ))
}

async fn file(
    State(c): State<AppState>,
    Query(q): Query<WtPath>,
) -> ApiResult<Json<canopy_core::fs::FileContent>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.wt)?;
            c.read_file(&root, &q.path)
        })
        .await?,
    ))
}

async fn all_paths(
    State(c): State<AppState>,
    Query(q): Query<Wt>,
) -> ApiResult<Json<Arc<canopy_core::pathlist::PathList>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.wt)?;
            c.all_paths(&root)
        })
        .await?,
    ))
}

async fn changes(
    State(c): State<AppState>,
    Query(q): Query<Wt>,
) -> ApiResult<Json<Arc<Vec<canopy_core::git::Change>>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.wt)?;
            c.changes(&root)
        })
        .await?,
    ))
}

async fn diff(
    State(c): State<AppState>,
    Query(q): Query<WtPath>,
) -> ApiResult<Json<canopy_core::git::FileDiff>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.wt)?;
            c.diff(&root, &q.path, q.old_path.as_deref())
        })
        .await?,
    ))
}
