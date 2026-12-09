use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use canopy_core::Error;
use serde_json::json;

pub struct ApiError(pub Error);

pub type ApiResult<T> = Result<T, ApiError>;

impl From<Error> for ApiError {
    fn from(e: Error) -> Self {
        ApiError(e)
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let status = match &self.0 {
            Error::NotFound(_) | Error::ProjectMissing(_) | Error::WorktreeMissing(_) => {
                StatusCode::NOT_FOUND
            }
            Error::Forbidden(_) => StatusCode::FORBIDDEN,
            Error::BadRequest(_) => StatusCode::BAD_REQUEST,
            Error::Git(_) | Error::Io(_) => StatusCode::INTERNAL_SERVER_ERROR,
        };
        if status.is_server_error() {
            tracing::error!("{}", self.0);
        }
        // a code the page acts on: a missing project or worktree replaces the view with a notice
        let code = match &self.0 {
            Error::ProjectMissing(_) => Some("project_missing"),
            Error::WorktreeMissing(_) => Some("worktree_missing"),
            _ => None,
        };
        (
            status,
            Json(json!({ "error": self.0.to_string(), "code": code })),
        )
            .into_response()
    }
}
