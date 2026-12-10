//! A worktree's files: the path list, one directory, one file, git status and
//! a file's diff against HEAD or against a text the browser kept.

use std::sync::Arc;

use axum::extract::{DefaultBodyLimit, Query, State};
use axum::http::{HeaderValue, header};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde::Deserialize;

use super::{AppState, WorktreePathQuery, WorktreeQuery, blocking};
use crate::error::ApiResult;

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/tree", get(tree))
        .route("/paths", get(all_paths))
        .route("/file", get(file))
        .route("/raw", get(raw))
        .route("/changes", get(changes))
        // GET: against HEAD; POST: against a text the browser sends, a file the
        // server once sent (at most 4 MiB), escaped as JSON
        .route(
            "/diff",
            get(diff).post(diff_against).layer(DefaultBodyLimit::max(
                6 * canopy_core::fs::MAX_TEXT_BYTES as usize + 64 * 1024,
            )),
        )
}

async fn tree(
    State(c): State<AppState>,
    Query(q): Query<WorktreePathQuery>,
) -> ApiResult<Json<Vec<canopy_core::fs::DirEntry>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.worktree)?;
            c.list_dir(&root, &q.path)
        })
        .await?,
    ))
}

async fn file(
    State(c): State<AppState>,
    Query(q): Query<WorktreePathQuery>,
) -> ApiResult<Json<canopy_core::fs::FileContent>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.worktree)?;
            c.read_file(&root, &q.path)
        })
        .await?,
    ))
}

/// A file's bytes, for the previews (`<img>`, the PDF viewer). The type
/// comes from the extension, and only image and PDF types are served as
/// such; anything else is a download. Never sniffed, and an SVG (which can
/// hold scripts) is sandboxed should it be opened on its own.
#[derive(serde::Deserialize)]
struct RawQuery {
    worktree: String,
    path: String,
    /// The file as it was in this revision (a commit id or ref) instead of on disk.
    revision: Option<String>,
    /// A blob by object id instead (`path` then only gives the type).
    oid: Option<String>,
}

async fn raw(State(c): State<AppState>, Query(q): Query<RawQuery>) -> ApiResult<Response> {
    let path = q.path.clone();
    let bytes = blocking(move || {
        let root = c.authorize(&q.worktree)?;
        match (&q.oid, &q.revision) {
            (Some(oid), _) => c.read_raw_blob(&root, oid),
            (None, Some(rev)) => c.read_raw_at(&root, rev, &q.path),
            (None, None) => c.read_raw(&root, &q.path),
        }
    })
    .await?;
    let mime = mime_guess::from_path(&path).first_or_octet_stream();
    let previewable =
        mime.type_() == mime_guess::mime::IMAGE || mime.essence_str() == "application/pdf";
    let content_type = if previewable {
        mime.essence_str().to_string()
    } else {
        "application/octet-stream".into()
    };
    let mut res = (
        [
            (header::CONTENT_TYPE, content_type),
            (header::X_CONTENT_TYPE_OPTIONS, "nosniff".into()),
            // files change under agents: always revalidate
            (header::CACHE_CONTROL, "no-cache".into()),
        ],
        bytes,
    )
        .into_response();
    // the PDF viewer is a plugin, which a sandbox would block; nothing else needs to run
    if mime.essence_str() != "application/pdf" {
        res.headers_mut().insert(
            header::CONTENT_SECURITY_POLICY,
            HeaderValue::from_static(
                "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'",
            ),
        );
    }
    Ok(res)
}

async fn all_paths(
    State(c): State<AppState>,
    Query(q): Query<WorktreeQuery>,
) -> ApiResult<Json<Arc<canopy_core::pathlist::PathList>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.worktree)?;
            c.all_paths(&root)
        })
        .await?,
    ))
}

async fn changes(
    State(c): State<AppState>,
    Query(q): Query<WorktreeQuery>,
) -> ApiResult<Json<Arc<Vec<canopy_core::git::Change>>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.worktree)?;
            c.changes(&root)
        })
        .await?,
    ))
}

async fn diff(
    State(c): State<AppState>,
    Query(q): Query<WorktreePathQuery>,
) -> ApiResult<Json<canopy_core::git::FileDiff>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&q.worktree)?;
            c.diff(&root, &q.path, q.old_path.as_deref())
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct DiffAgainstBody {
    worktree: String,
    path: String,
    /// The text to compare the working tree's file with; `null` for a file
    /// that did not exist.
    old: Option<String>,
}

/// The working tree's file against a text the browser kept (the Changes
/// view's "since review": the file as it was reviewed). A POST only because
/// the text can be megabytes; it reads, never writes.
async fn diff_against(
    State(c): State<AppState>,
    Json(b): Json<DiffAgainstBody>,
) -> ApiResult<Json<canopy_core::git::FileDiff>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&b.worktree)?;
            c.diff_against(&root, &b.path, b.old)
        })
        .await?,
    ))
}
