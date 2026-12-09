//! The machine Canopy runs on: the native folder dialog and "reveal in
//! Finder". Only offered on a loopback bind (no token): on a remote bind the
//! dialog would open on the wrong screen.

use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::post;
use axum::{Extension, Json, Router};
use serde::{Deserialize, Serialize};

use super::{AppState, blocking};
use crate::picker::{self, Picked};

pub fn routes(native_picker: bool) -> Router<AppState> {
    Router::new()
        .route("/pick-folder", post(pick_folder))
        .route("/reveal", post(reveal))
        .layer(Extension(NativePicker(native_picker)))
}

#[derive(Clone, Copy)]
struct NativePicker(bool);

#[derive(Serialize, ts_rs::TS)]
#[ts(export)]
struct PickResult {
    /// `None` when the user cancelled the dialog.
    path: Option<String>,
}

#[derive(Deserialize)]
struct RevealBody {
    worktree: String,
    #[serde(default)]
    path: String,
}

/// "Reveal in Finder": select the file in the OS file manager. Local binds only.
async fn reveal(
    State(c): State<AppState>,
    Extension(NativePicker(allowed)): Extension<NativePicker>,
    Json(b): Json<RevealBody>,
) -> Response {
    if !allowed {
        return (
            StatusCode::NOT_IMPLEMENTED,
            Json(serde_json::json!({ "error": "only available on a loopback bind" })),
        )
            .into_response();
    }
    let res = blocking(move || {
        let root = c.authorize(&b.worktree)?;
        let target = canopy_core::paths::resolve_existing(&root, &b.path)?;
        picker::reveal(&target).map_err(canopy_core::Error::Io)
    })
    .await;
    match res {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => e.into_response(),
    }
}

async fn pick_folder(Extension(NativePicker(allowed)): Extension<NativePicker>) -> Response {
    if !allowed {
        return (
            StatusCode::NOT_IMPLEMENTED,
            Json(serde_json::json!({ "error": "native folder dialog is only available on a loopback bind" })),
        )
            .into_response();
    }
    let picked = tokio::task::spawn_blocking(|| picker::pick_folder("选择一个 git 仓库")).await;
    match picked {
        Ok(Picked::Path(p)) => Json(PickResult { path: Some(p) }).into_response(),
        Ok(Picked::Cancelled) => Json(PickResult { path: None }).into_response(),
        Ok(Picked::Unsupported(why)) => (
            StatusCode::NOT_IMPLEMENTED,
            Json(serde_json::json!({ "error": why })),
        )
            .into_response(),
        Err(e) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "error": e.to_string() })),
        )
            .into_response(),
    }
}
