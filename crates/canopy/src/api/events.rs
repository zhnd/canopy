//! The live change stream (server-sent events).

use std::convert::Infallible;

use axum::Router;
use axum::extract::{Query, State};
use axum::http::header;
use axum::response::IntoResponse;
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::routing::get;
use canopy_core::watch::{ChangeEvent, ChangeScope};
use tokio_stream::StreamExt;
use tokio_stream::wrappers::BroadcastStream;
use tokio_stream::wrappers::errors::BroadcastStreamRecvError;

use super::{AppState, WorktreeQuery, blocking};
use crate::error::ApiResult;

pub fn routes() -> Router<AppState> {
    Router::new().route("/events", get(events))
}

/// Server-sent change notifications for one worktree. The client refetches
/// whatever it is showing; payloads stay tiny.
async fn events(
    State(c): State<AppState>,
    Query(q): Query<WorktreeQuery>,
) -> ApiResult<impl IntoResponse> {
    let watch = blocking(move || {
        let root = c.authorize(&q.worktree)?;
        c.watch(&root)
    })
    .await?;
    let rx = watch.subscribe();
    let ready = tokio_stream::once(Ok::<_, Infallible>(
        Event::default().event("ready").data("{}"),
    ));
    let updates = BroadcastStream::new(rx).map(move |msg| {
        let _alive = &watch; // the stream owns the watch; disconnect drops it
        let ev = match msg {
            Ok(ev) => ev,
            Err(BroadcastStreamRecvError::Lagged(_)) => ChangeEvent {
                scope: ChangeScope::Resync,
                paths: None,
            },
        };
        Ok(Event::default()
            .event("change")
            .json_data(ev)
            .expect("event serializes"))
    });
    let sse = Sse::new(ready.chain(updates)).keep_alive(KeepAlive::default());
    // no-transform: proxies must not compress the stream, which would hold
    // events in a buffer (the Next dev proxy gzips by default)
    Ok(([(header::CACHE_CONTROL, "no-cache, no-transform")], sse))
}
