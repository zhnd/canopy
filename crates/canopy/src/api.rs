//! JSON + SSE API. Every handler that touches the disk runs on the blocking pool.

use std::convert::Infallible;
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering as AtomicOrdering};
use std::time::Duration;

use axum::extract::{Path, Query, State};
use axum::http::{StatusCode, header};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{delete, get, post};
use axum::{Extension, Json, Router};
use canopy_core::Canopy;
use canopy_core::watch::{ChangeEvent, ChangeScope};
use serde::{Deserialize, Serialize};
use tokio_stream::StreamExt;
use tokio_stream::wrappers::BroadcastStream;
use tokio_stream::wrappers::errors::BroadcastStreamRecvError;
use tower_http::timeout::TimeoutLayer;

use crate::error::{ApiError, ApiResult};
use crate::picker::{self, Picked};

pub type AppState = Arc<Canopy>;

/// Ordinary requests must finish quickly: a stuck one would hold one of the
/// browser's 6 HTTP/1.1 connections to this host and, a few of them later,
/// freeze the whole page.
const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);

pub fn router(native_picker: bool) -> Router<AppState> {
    let bounded = Router::new()
        .route("/health", get(|| async { "ok" }))
        .route("/projects", get(list_projects).post(add_project))
        .route("/projects/{id}", delete(remove_project))
        .route("/projects/{id}/worktrees", get(worktrees))
        .route("/tree", get(tree))
        .route("/paths", get(all_paths))
        .route("/file", get(file))
        .route("/changes", get(changes))
        .route("/diff", get(diff))
        .route("/search", get(search))
        .route("/git/log", get(git_log))
        .route("/git/commit", get(git_commit))
        .route("/git/patch", get(git_patch))
        .route("/git/file-history", get(git_file_history))
        .route("/git/blame", get(git_blame))
        .route("/git/blob", get(git_blob))
        .route("/git/compare", get(git_compare))
        .route("/git/refs", get(git_refs))
        .route("/git/repo", get(git_repo))
        .route("/git/line-history", get(git_line_history))
        .route("/git/show", get(git_show))
        .route("/git/branches", get(git_branches))
        .route("/git/remote-branches", get(git_remote_branches))
        .route("/git/tags", get(git_tags))
        .route("/git/stashes", get(git_stashes))
        .route("/git/contributors", get(git_contributors))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::GATEWAY_TIMEOUT,
            REQUEST_TIMEOUT,
        ));
    // long-lived by design: the SSE stream, and a dialog waiting on a human
    let unbounded = Router::new()
        .route("/events", get(events))
        .route("/pick-folder", post(pick_folder))
        .route("/reveal", post(reveal))
        .layer(Extension(NativePicker(native_picker)));
    bounded.merge(unbounded)
}

#[derive(Clone, Copy)]
struct NativePicker(bool);

#[derive(Serialize)]
struct PickResult {
    /// `None` when the user cancelled the dialog.
    path: Option<String>,
}

#[derive(Deserialize)]
struct RevealBody {
    wt: String,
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
        let root = c.authorize(&b.wt)?;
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

/// Run blocking core work off the async runtime.
async fn blocking<T, F>(f: F) -> ApiResult<T>
where
    F: FnOnce() -> canopy_core::Result<T> + Send + 'static,
    T: Send + 'static,
{
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|e| ApiError(canopy_core::Error::Io(std::io::Error::other(e))))?
        .map_err(ApiError)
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

#[derive(Deserialize)]
struct WtPath {
    /// Absolute worktree root.
    wt: String,
    /// Root-relative path.
    #[serde(default)]
    path: String,
    old_path: Option<String>,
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

#[derive(Deserialize)]
struct Wt {
    wt: String,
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

// ---- history (GitLens-style views; read-only) ---------------------------------

use canopy_core::history;

#[derive(Deserialize)]
struct LogParams {
    wt: String,
    #[serde(default)]
    scope: history::LogScope,
    #[serde(default)]
    skip: usize,
    #[serde(default = "default_page")]
    limit: usize,
    grep: Option<String>,
    author: Option<String>,
    path: Option<String>,
    sha: Option<String>,
    branch: Option<String>,
}

fn default_page() -> usize {
    300
}

async fn git_log(
    State(c): State<AppState>,
    Query(p): Query<LogParams>,
) -> ApiResult<Json<history::LogPage>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            let filter = history::LogFilter {
                grep: p.grep,
                author: p.author,
                path: p.path,
                sha: p.sha,
                branch: p.branch,
            };
            history::log(&root, p.scope, p.skip, p.limit, &filter)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct ShaParams {
    wt: String,
    sha: String,
    path: Option<String>,
}

async fn git_commit(
    State(c): State<AppState>,
    Query(p): Query<ShaParams>,
) -> ApiResult<Json<history::CommitDetail>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::commit(&root, &p.sha)
        })
        .await?,
    ))
}

async fn git_patch(
    State(c): State<AppState>,
    Query(p): Query<ShaParams>,
) -> ApiResult<Json<history::CommitPatch>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::commit_patch(&root, &p.sha, p.path.as_deref())
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct FileHistoryParams {
    wt: String,
    path: String,
    #[serde(default)]
    skip: usize,
    #[serde(default = "default_page")]
    limit: usize,
}

#[derive(serde::Serialize)]
struct FileHistoryPage {
    entries: Vec<history::FileHistoryEntry>,
    more: bool,
}

async fn git_file_history(
    State(c): State<AppState>,
    Query(p): Query<FileHistoryParams>,
) -> ApiResult<Json<FileHistoryPage>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            let (entries, more) = history::file_history(&root, &p.path, p.skip, p.limit)?;
            Ok(FileHistoryPage { entries, more })
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct CompareParams {
    wt: String,
    base: String,
    #[serde(default = "yes")]
    worktree: bool,
}

fn yes() -> bool {
    true
}

async fn git_compare(
    State(c): State<AppState>,
    Query(p): Query<CompareParams>,
) -> ApiResult<Json<history::Compare>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::compare(&root, &p.base, p.worktree)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct RefsParams {
    wt: String,
    #[serde(default)]
    q: String,
}

async fn git_refs(
    State(c): State<AppState>,
    Query(p): Query<RefsParams>,
) -> ApiResult<Json<Vec<history::RefLabel>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::refs(&root, &p.q, 60)
        })
        .await?,
    ))
}

#[derive(serde::Serialize)]
struct RepoInfo {
    /// https URL of origin, for "open on GitHub / GitLab / CNB".
    web: Option<String>,
    /// Suggested base to compare against (origin/HEAD, main, master).
    default_base: Option<String>,
    /// Current branch vs its upstream (ahead = unpushed, behind = unpulled).
    upstream: Option<history::UpstreamStatus>,
}

async fn git_repo(State(c): State<AppState>, Query(p): Query<Wt>) -> ApiResult<Json<RepoInfo>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            Ok(RepoInfo {
                web: history::remote_web(&root),
                default_base: history::default_base(&root),
                upstream: history::upstream_status(&root),
            })
        })
        .await?,
    ))
}

async fn git_branches(
    State(c): State<AppState>,
    Query(p): Query<Wt>,
) -> ApiResult<Json<Vec<history::BranchInfo>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::branches(&root)
        })
        .await?,
    ))
}

#[derive(serde::Serialize)]
struct Listing<T> {
    items: Vec<T>,
    /// Matches before the limit.
    total: usize,
}

async fn git_remote_branches(
    State(c): State<AppState>,
    Query(p): Query<RefsParams>,
) -> ApiResult<Json<Listing<history::BranchInfo>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            let (items, total) = history::remote_branches(&root, &p.q, 100)?;
            Ok(Listing { items, total })
        })
        .await?,
    ))
}

async fn git_tags(
    State(c): State<AppState>,
    Query(p): Query<RefsParams>,
) -> ApiResult<Json<Listing<history::TagInfo>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            let (items, total) = history::tags(&root, &p.q, 100)?;
            Ok(Listing { items, total })
        })
        .await?,
    ))
}

async fn git_stashes(
    State(c): State<AppState>,
    Query(p): Query<Wt>,
) -> ApiResult<Json<Vec<history::StashInfo>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::stashes(&root)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct ContributorsParams {
    wt: String,
    days: Option<u32>,
}

async fn git_contributors(
    State(c): State<AppState>,
    Query(p): Query<ContributorsParams>,
) -> ApiResult<Json<Vec<history::Contributor>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::contributors(&root, p.days)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct LineHistoryParams {
    wt: String,
    path: String,
    start: u32,
    end: u32,
}

async fn git_line_history(
    State(c): State<AppState>,
    Query(p): Query<LineHistoryParams>,
) -> ApiResult<Json<Vec<history::CommitSummary>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::line_history(&root, &p.path, p.start, p.end)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct ShowParams {
    wt: String,
    rev: String,
    path: String,
}

async fn git_show(
    State(c): State<AppState>,
    Query(p): Query<ShowParams>,
) -> ApiResult<Json<Option<canopy_core::fs::FileContent>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            c.file_at(&root, &p.rev, &p.path)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct BlobParams {
    wt: String,
    oid: String,
}

async fn git_blob(
    State(c): State<AppState>,
    Query(p): Query<BlobParams>,
) -> ApiResult<Json<canopy_core::fs::FileContent>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            c.blob(&root, &p.oid)
        })
        .await?,
    ))
}

async fn git_blame(
    State(c): State<AppState>,
    Query(p): Query<WtPath>,
) -> ApiResult<Json<history::Blame>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.wt)?;
            history::blame(&root, &p.path)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct SearchParams {
    wt: String,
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
            let root = c.authorize(&p.wt)?;
            c.search(&root, &query, &cancel)
        })
        .await?,
    ))
}

/// Server-sent change notifications for one worktree. The client refetches
/// whatever it is showing; payloads stay tiny.
async fn events(State(c): State<AppState>, Query(q): Query<Wt>) -> ApiResult<impl IntoResponse> {
    let watch = blocking(move || {
        let root = c.authorize(&q.wt)?;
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
