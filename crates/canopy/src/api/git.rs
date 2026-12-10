//! Git history, read-only (GitLens-style views), under `/api/git`.

use axum::extract::{Query, State};
use axum::routing::get;
use axum::{Json, Router};
use serde::Deserialize;

use canopy_core::history;

use super::{AppState, WorktreePathQuery, WorktreeQuery, blocking};
use crate::error::ApiResult;

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/log", get(git_log))
        .route("/commit", get(git_commit))
        .route("/patch", get(git_patch))
        .route("/file-history", get(git_file_history))
        .route("/blame", get(git_blame))
        .route("/blob", get(git_blob))
        .route("/blob-diff", get(git_blob_diff))
        .route("/compare", get(git_compare))
        .route("/fork-point", get(git_fork_point))
        .route("/refs", get(git_refs))
        .route("/repo", get(git_repo))
        .route("/line-history", get(git_line_history))
        .route("/show", get(git_show))
        .route("/branches", get(git_branches))
        .route("/remote-branches", get(git_remote_branches))
        .route("/tags", get(git_tags))
        .route("/stashes", get(git_stashes))
        .route("/contributors", get(git_contributors))
}

#[derive(Deserialize)]
struct LogParams {
    worktree: String,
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
    first_parent: Option<bool>,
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
            let root = c.authorize(&p.worktree)?;
            let filter = history::LogFilter {
                grep: p.grep,
                author: p.author,
                path: p.path,
                sha: p.sha,
                branch: p.branch,
                first_parent: p.first_parent,
            };
            history::log(&root, p.scope, p.skip, p.limit, &filter)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct ShaParams {
    worktree: String,
    sha: String,
}

async fn git_commit(
    State(c): State<AppState>,
    Query(p): Query<ShaParams>,
) -> ApiResult<Json<history::CommitDetail>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            history::commit(&root, &p.sha)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct PatchParams {
    worktree: String,
    sha: String,
    path: Option<String>,
    /// The diff settings: ignore whitespace (`-w`), context lines (`-U<n>`).
    #[serde(default)]
    ignore_whitespace: bool,
    context: Option<u32>,
}

async fn git_patch(
    State(c): State<AppState>,
    Query(p): Query<PatchParams>,
) -> ApiResult<Json<history::CommitPatch>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            let opts = history::PatchOptions {
                ignore_whitespace: p.ignore_whitespace,
                context: p.context,
            };
            history::commit_patch(&root, &p.sha, p.path.as_deref(), opts)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct FileHistoryParams {
    worktree: String,
    path: String,
    #[serde(default)]
    skip: usize,
    #[serde(default = "default_page")]
    limit: usize,
}

#[derive(serde::Serialize, ts_rs::TS)]
#[ts(export)]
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
            let root = c.authorize(&p.worktree)?;
            let (entries, more) = history::file_history(&root, &p.path, p.skip, p.limit)?;
            Ok(FileHistoryPage { entries, more })
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct CompareParams {
    worktree: String,
    base: String,
    #[serde(default = "yes")]
    with_uncommitted: bool,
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
            let root = c.authorize(&p.worktree)?;
            history::compare(&root, &p.base, p.with_uncommitted)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct ForkPointParams {
    worktree: String,
    base: String,
}

async fn git_fork_point(
    State(c): State<AppState>,
    Query(p): Query<ForkPointParams>,
) -> ApiResult<Json<history::ForkPoint>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            history::fork_point(&root, &p.base)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct RefsParams {
    worktree: String,
    #[serde(default)]
    q: String,
}

async fn git_refs(
    State(c): State<AppState>,
    Query(p): Query<RefsParams>,
) -> ApiResult<Json<Vec<history::RefLabel>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            history::refs(&root, &p.q, 60)
        })
        .await?,
    ))
}

#[derive(serde::Serialize, ts_rs::TS)]
#[ts(export)]
struct RepoInfo {
    /// https URL of origin, for "open on GitHub / GitLab / CNB".
    web: Option<String>,
    /// Suggested base to compare against (origin/HEAD, main, master).
    default_base: Option<String>,
    /// Current branch vs its upstream (ahead = unpushed, behind = unpulled).
    upstream: Option<history::UpstreamStatus>,
}

async fn git_repo(
    State(c): State<AppState>,
    Query(p): Query<WorktreeQuery>,
) -> ApiResult<Json<RepoInfo>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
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
    Query(p): Query<WorktreeQuery>,
) -> ApiResult<Json<Vec<history::BranchInfo>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            history::branches(&root)
        })
        .await?,
    ))
}

#[derive(serde::Serialize, ts_rs::TS)]
#[ts(export)]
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
            let root = c.authorize(&p.worktree)?;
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
            let root = c.authorize(&p.worktree)?;
            let (items, total) = history::tags(&root, &p.q, 100)?;
            Ok(Listing { items, total })
        })
        .await?,
    ))
}

async fn git_stashes(
    State(c): State<AppState>,
    Query(p): Query<WorktreeQuery>,
) -> ApiResult<Json<Vec<history::StashInfo>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            history::stashes(&root)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct ContributorsParams {
    worktree: String,
    days: Option<u32>,
}

async fn git_contributors(
    State(c): State<AppState>,
    Query(p): Query<ContributorsParams>,
) -> ApiResult<Json<Vec<history::Contributor>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            history::contributors(&root, p.days)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct LineHistoryParams {
    worktree: String,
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
            let root = c.authorize(&p.worktree)?;
            history::line_history(&root, &p.path, p.start, p.end)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct ShowParams {
    worktree: String,
    revision: String,
    path: String,
}

async fn git_show(
    State(c): State<AppState>,
    Query(p): Query<ShowParams>,
) -> ApiResult<Json<Option<canopy_core::fs::FileContent>>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            c.file_at(&root, &p.revision, &p.path)
        })
        .await?,
    ))
}

#[derive(Deserialize)]
struct BlobParams {
    worktree: String,
    oid: String,
}

#[derive(Deserialize)]
struct BlobDiffParams {
    worktree: String,
    path: String,
    old_path: Option<String>,
    /// The old side's blob id; absent when the file did not exist.
    old: Option<String>,
    /// The new side's blob id, or `worktree` for the working tree's file;
    /// absent when the file is gone.
    new: Option<String>,
}

/// A file's diff between two blobs, or a blob and the working tree: a
/// commit's file, a comparison's.
async fn git_blob_diff(
    State(c): State<AppState>,
    Query(p): Query<BlobDiffParams>,
) -> ApiResult<Json<canopy_core::git::FileDiff>> {
    let side = |s: Option<String>| match s {
        None => canopy_core::DiffSide::Missing,
        Some(s) if s.is_empty() => canopy_core::DiffSide::Missing,
        Some(s) if s == "worktree" => canopy_core::DiffSide::Worktree,
        Some(oid) => canopy_core::DiffSide::Blob(oid),
    };
    let (old, new) = (side(p.old), side(p.new));
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            c.blob_diff(&root, &p.path, p.old_path.as_deref(), &old, &new)
        })
        .await?,
    ))
}

async fn git_blob(
    State(c): State<AppState>,
    Query(p): Query<BlobParams>,
) -> ApiResult<Json<canopy_core::fs::FileContent>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            c.blob(&root, &p.oid)
        })
        .await?,
    ))
}

async fn git_blame(
    State(c): State<AppState>,
    Query(p): Query<WorktreePathQuery>,
) -> ApiResult<Json<history::Blame>> {
    Ok(Json(
        blocking(move || {
            let root = c.authorize(&p.worktree)?;
            history::blame(&root, &p.path)
        })
        .await?,
    ))
}
