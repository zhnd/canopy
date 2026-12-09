//! The HTTP server: the API under `/api`, the embedded UI for everything
//! else, compression, and the access guard (Host check, optional token).

pub mod assets;
pub mod security;

use std::sync::Arc;

use axum::Router;
use axum::middleware;
use canopy_core::Canopy;
use tokio::net::TcpListener;
use tower_http::compression::CompressionLayer;

use crate::api;

/// The whole application. The native folder dialog and "reveal in Finder" are
/// offered only without a token (a loopback bind): they act on the server's screen.
pub fn app(core: Arc<Canopy>, token: Option<String>) -> Router {
    let native = token.is_none();
    let guard = security::Guard {
        token: token.map(Into::into),
    };
    Router::new()
        .nest("/api", api::router(native).with_state(core))
        .fallback(assets::serve)
        // gzip/br/zstd; the default predicate already skips SSE and images
        .layer(CompressionLayer::new())
        .layer(middleware::from_fn_with_state(guard, security::guard))
}

/// Serve until Ctrl-C.
pub async fn serve(listener: TcpListener, app: Router) -> std::io::Result<()> {
    axum::serve(listener, app)
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
}
