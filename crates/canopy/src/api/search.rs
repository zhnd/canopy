//! Content search, cancelled when the client goes away.

use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering as AtomicOrdering};

use axum::extract::{Query, State};
use axum::routing::get;
use axum::{Json, Router};
use serde::Deserialize;

use super::{AppState, blocking};
use crate::error::ApiResult;

pub fn routes() -> Router<AppState> {
    Router::new().route("/search", get(search))
}

#[derive(Deserialize)]
struct SearchParams {
    worktree: String,
    q: String,
    #[serde(default)]
    regex: bool,
    #[serde(default)]
    case_sensitive: bool,
    #[serde(default)]
    whole_word: bool,
    dir: Option<String>,
}

/// Sets the flag when dropped: axum drops the handler future when the client
/// disconnects (or the timeout fires), which tells the walker to stop.
struct CancelOnDrop(Arc<AtomicBool>);

impl Drop for CancelOnDrop {
    fn drop(&mut self) {
        self.0.store(true, AtomicOrdering::Relaxed);
    }
}

async fn search(
    State(c): State<AppState>,
    Query(p): Query<SearchParams>,
) -> ApiResult<Json<canopy_core::search::SearchResult>> {
    let cancel = Arc::new(AtomicBool::new(false));
    let _guard = CancelOnDrop(cancel.clone());
    let query = canopy_core::search::SearchQuery {
        q: p.q,
        regex: p.regex,
        case_sensitive: p.case_sensitive,
        whole_word: p.whole_word,
        dir: p.dir,
    };
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            c.search(&root, &query, &cancel)
        })
        .await?,
    ))
}
