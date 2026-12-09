//! JSON + SSE API under `/api`, one module per area. Every handler that
//! touches the disk runs on the blocking pool (`blocking`).

mod events;
mod files;
mod git;
mod projects;
mod search;
mod system;

use std::sync::Arc;
use std::time::Duration;

use axum::Router;
use axum::http::StatusCode;
use axum::routing::get;
use canopy_core::Canopy;
use serde::Deserialize;
use tower_http::timeout::TimeoutLayer;

use crate::error::{ApiError, ApiResult};

pub fn router(native_picker: bool) -> Router<AppState> {
    let bounded = Router::new()
        .route("/health", get(|| async { "ok" }))
        .merge(projects::routes())
        .merge(files::routes())
        .merge(search::routes())
        .nest("/git", git::routes())
        .layer(TimeoutLayer::with_status_code(
            StatusCode::GATEWAY_TIMEOUT,
            REQUEST_TIMEOUT,
        ));
    // long-lived by design: the SSE stream, and a dialog waiting on a human
    let unbounded = Router::new()
        .merge(events::routes())
        .merge(system::routes(native_picker));
    bounded.merge(unbounded)
}

pub type AppState = Arc<Canopy>;

/// Ordinary requests must finish quickly: a stuck one would hold one of the
/// browser's 6 HTTP/1.1 connections to this host and, a few of them later,
/// freeze the whole page.
const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);

/// Run blocking core work off the async runtime.
pub(crate) async fn blocking<T, F>(f: F) -> ApiResult<T>
where
    F: FnOnce() -> canopy_core::Result<T> + Send + 'static,
    T: Send + 'static,
{
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|e| ApiError(canopy_core::Error::Io(std::io::Error::other(e))))?
        .map_err(ApiError)
}

#[derive(Deserialize)]
pub(crate) struct WorktreePathQuery {
    /// Absolute worktree root.
    pub worktree: String,
    /// Root-relative path.
    #[serde(default)]
    pub path: String,
    pub old_path: Option<String>,
}

#[derive(Deserialize)]
pub(crate) struct WorktreeQuery {
    pub worktree: String,
}
