//! Read-only git history: commit log (for the graph), commit details + patch,
//! file history (follows renames) and line blame. All via the `git` binary,
//! with field / record separators (\x1f / \x1e) that never occur in git output
//! fields, so commit messages cannot break parsing.

use std::collections::HashMap;
use std::path::Path;

use serde::Serialize;

use crate::{Error, Result, gitcli, paths};

const FS: char = '\x1f';
const RS: char = '\x1e';
/// Patches above this size are cut (a vendored blob in one commit must not
/// freeze the browser).
const MAX_PATCH_BYTES: usize = 6 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RefKind {
    /// The branch HEAD points at (`HEAD -> main`).
    Head,
    Branch,
    Remote,
    Tag,
    /// Detached `HEAD`.
    DetachedHead,
}

#[derive(Debug, Clone, Serialize)]
pub struct RefLabel {
    pub name: String,
    pub kind: RefKind,
}

#[derive(Debug, Clone, Serialize)]
pub struct CommitSummary {
    pub sha: String,
    pub parents: Vec<String>,
    pub author: String,
    pub email: String,
    /// Unix seconds (author date).
    pub time: i64,
    pub subject: String,
    pub refs: Vec<RefLabel>,
}

/// Which history the graph shows. `Current` matches VS Code's default.
#[derive(Debug, Clone, Copy, serde::Deserialize, Default)]
#[serde(rename_all = "snake_case")]
pub enum LogScope {
    /// HEAD plus its upstream.
    #[default]
    Current,
    /// All local branches.
    Local,
    /// Every ref (except stash).
    All,
}

#[derive(Debug, Serialize)]
pub struct LogPage {
    pub commits: Vec<CommitSummary>,
    /// More commits exist after this page.
    pub more: bool,
    /// Upstream of the current branch, if any (`origin/main`).
    pub upstream: Option<String>,
}

const SUMMARY_FMT: &str = "%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%D%x1f%s%x1e";

fn check_sha(sha: &str) -> Result<&str> {
    if (4..=64).contains(&sha.len()) && sha.bytes().all(|b| b.is_ascii_hexdigit()) {
        Ok(sha)
    } else {
        Err(Error::BadRequest(format!("invalid commit id: {sha}")))
    }
}

fn upstream(root: &Path) -> Option<String> {
    gitcli::run_string(
        root,
        &[
            "rev-parse",
            "--abbrev-ref",
            "--symbolic-full-name",
            "@{upstream}",
        ],
    )
    .ok()
    .filter(|s| !s.is_empty())
}

/// Graph search (GitLens-style): message text, author, a path, or a commit id.
#[derive(Debug, Default, serde::Deserialize)]
pub struct LogFilter {
    /// Substring of the commit message (case-insensitive, fixed string).
    pub grep: Option<String>,
    /// Substring of the author name or email.
    pub author: Option<String>,
    /// Only commits touching this path (file or folder).
    pub path: Option<String>,
    /// Show just this commit (and nothing else).
    pub sha: Option<String>,
    /// Only this branch's history (overrides the scope).
    pub branch: Option<String>,
}

impl LogFilter {
    fn is_empty(&self) -> bool {
        [
            &self.grep,
            &self.author,
            &self.path,
            &self.sha,
            &self.branch,
        ]
        .iter()
        .all(|v| v.as_deref().is_none_or(str::is_empty))
    }
}

pub fn log(
    root: &Path,
    scope: LogScope,
    skip: usize,
    limit: usize,
    filter: &LogFilter,
) -> Result<LogPage> {
    let limit = limit.clamp(1, 2000);
    let up = upstream(root);
    if let Some(sha) = filter.sha.as_deref().filter(|s| !s.is_empty()) {
        let sha = check_sha(sha)?;
        let fmt = format!("--format={SUMMARY_FMT}");
        let out = gitcli::run_string(
            root,
            &["log", "--decorate=full", "-n", "1", &fmt, sha, "--"],
        )
        .map_err(|_| Error::NotFound(format!("commit {sha}")))?;
        return Ok(LogPage {
            commits: parse_summaries(&out),
            more: false,
            upstream: up,
        });
    }
    let (skip_s, n_s) = (
        format!("--skip={skip}"),
        format!("--max-count={}", limit + 1),
    );
    let mut args = vec!["log", "--topo-order", "--decorate=full", &skip_s, &n_s];
    let fmt = format!("--format={SUMMARY_FMT}");
    args.push(&fmt);
    let grep_arg;
    let author_arg;
    if !filter.is_empty() {
        args.extend(["--regexp-ignore-case", "--fixed-strings"]);
        if let Some(g) = filter.grep.as_deref().filter(|s| !s.is_empty()) {
            grep_arg = format!("--grep={g}");
            args.push(&grep_arg);
        }
        if let Some(a) = filter.author.as_deref().filter(|s| !s.is_empty()) {
            author_arg = format!("--author={a}");
            args.push(&author_arg);
        }
    }
    let branch = filter
        .branch
        .as_deref()
        .filter(|b| !b.is_empty())
        .map(check_ref)
        .transpose()?;
    match scope {
        _ if branch.is_some() => args.push(branch.unwrap_or_default()),
        LogScope::Current => {
            args.push("HEAD");
            if let Some(u) = up.as_deref() {
                args.push(u);
            }
        }
        LogScope::Local => args.extend(["HEAD", "--branches"]),
        LogScope::All => args.extend(["--exclude=refs/stash", "--all"]),
    }
    args.push("--");
    let path_arg;
    if let Some(p) = filter.path.as_deref().filter(|s| !s.is_empty()) {
        paths::join(root, p)?;
        path_arg = p.to_string();
        args.push(&path_arg);
    }
    let out = gitcli::run_string(root, &args)?;
    let mut commits = parse_summaries(&out);
    let more = commits.len() > limit;
    commits.truncate(limit);
    Ok(LogPage {
        commits,
        more,
        upstream: up,
    })
}

fn parse_summaries(out: &str) -> Vec<CommitSummary> {
    out.split(RS)
        .filter_map(|rec| {
            let rec = rec.trim_start_matches('\n');
            if rec.is_empty() {
                return None;
            }
            let f: Vec<&str> = rec.splitn(7, FS).collect();
            if f.len() < 7 {
                return None;
            }
            Some(CommitSummary {
                sha: f[0].to_string(),
                parents: f[1].split_whitespace().map(str::to_string).collect(),
                author: f[2].to_string(),
                email: f[3].to_string(),
                time: f[4].parse().unwrap_or(0),
                refs: parse_refs(f[5]),
                subject: f[6].to_string(),
            })
        })
        .collect()
}

/// `%D` with `--decorate=full`: "HEAD -> refs/heads/main, refs/remotes/origin/main, tag: refs/tags/v1".
fn parse_refs(d: &str) -> Vec<RefLabel> {
    let mut out = Vec::new();
    for part in d.split(", ").map(str::trim).filter(|s| !s.is_empty()) {
        if let Some(b) = part.strip_prefix("HEAD -> ") {
            out.push(RefLabel {
                name: b.trim_start_matches("refs/heads/").into(),
                kind: RefKind::Head,
            });
        } else if part == "HEAD" {
            out.push(RefLabel {
                name: "HEAD".into(),
                kind: RefKind::DetachedHead,
            });
        } else if let Some(t) = part.strip_prefix("tag: ") {
            out.push(RefLabel {
                name: t.trim_start_matches("refs/tags/").into(),
                kind: RefKind::Tag,
            });
        } else if let Some(b) = part.strip_prefix("refs/heads/") {
            out.push(RefLabel {
                name: b.into(),
                kind: RefKind::Branch,
            });
        } else if let Some(r) = part.strip_prefix("refs/remotes/") {
            if r.ends_with("/HEAD") {
                continue; // origin/HEAD is noise
            }
            out.push(RefLabel {
                name: r.into(),
                kind: RefKind::Remote,
            });
        } else {
            out.push(RefLabel {
                name: part.into(),
                kind: RefKind::Branch,
            });
        }
    }
    out
}

// ---- commit details -------------------------------------------------------------

#[derive(Debug, Serialize)]
pub struct CommitFile {
    pub path: String,
    pub old_path: Option<String>,
    /// git status letter: A M D R C T.
    pub status: String,
    pub additions: Option<u64>,
    pub deletions: Option<u64>,
    pub binary: bool,
    /// Blob ids before / after (all zeros when that side does not exist).
    pub old_oid: String,
    pub new_oid: String,
}

#[derive(Debug, Serialize)]
pub struct CommitDetail {
    #[serde(flatten)]
    pub summary: CommitSummary,
    pub committer: String,
    pub committer_email: String,
    pub commit_time: i64,
    /// Full message (subject + body).
    pub message: String,
    /// What the file list / patch is compared against (first parent; none for a root commit).
    pub base: Option<String>,
    pub files: Vec<CommitFile>,
}

pub fn commit(root: &Path, sha: &str) -> Result<CommitDetail> {
    let sha = check_sha(sha)?;
    let fmt = format!("--format={SUMMARY_FMT}%cn%x1f%ce%x1f%ct%x1f%B");
    let out = gitcli::run_string(root, &["show", "-s", "--decorate=full", &fmt, sha, "--"])?;
    let (head, rest) = out
        .split_once(RS)
        .ok_or_else(|| Error::Git("unexpected git show output".into()))?;
    let summary = parse_summaries(&format!("{head}{RS}"))
        .pop()
        .ok_or_else(|| Error::Git("unexpected git show output".into()))?;
    let r: Vec<&str> = rest.splitn(4, FS).collect();
    let base = summary.parents.first().cloned();
    let files = changed_files(root, base.as_deref(), &summary.sha)?;
    Ok(CommitDetail {
        committer: r.first().copied().unwrap_or_default().to_string(),
        committer_email: r.get(1).copied().unwrap_or_default().to_string(),
        commit_time: r.get(2).and_then(|t| t.parse().ok()).unwrap_or(0),
        message: r.get(3).copied().unwrap_or_default().trim_end().to_string(),
        base,
        files,
        summary,
    })
}

/// `diff-tree` args comparing `sha` with its first parent (or the empty tree).
fn diff_base_args<'a>(base: Option<&'a str>, sha: &'a str) -> Vec<&'a str> {
    match base {
        Some(b) => vec![b, sha],
        None => vec!["--root", sha],
    }
}

fn changed_files(root: &Path, base: Option<&str>, sha: &str) -> Result<Vec<CommitFile>> {
    let mut a = vec![
        "diff-tree",
        "-r",
        "-M",
        "--no-commit-id",
        "-z",
        "--raw",
        "--no-abbrev",
    ];
    a.extend(diff_base_args(base, sha));
    let mut b = vec!["diff-tree", "-r", "-M", "--no-commit-id", "-z", "--numstat"];
    b.extend(diff_base_args(base, sha));
    Ok(parse_raw_numstat(
        &gitcli::run(root, &a)?,
        &gitcli::run(root, &b)?,
    ))
}

/// `--raw -z` (":<mode> <mode> <old oid> <new oid> <status>\0<path>\0", renames:
/// two paths) joined with `--numstat -z` line counts.
fn parse_raw_numstat(raw: &[u8], nums: &[u8]) -> Vec<CommitFile> {
    let mut stats: HashMap<String, (Option<u64>, Option<u64>)> = HashMap::new();
    // numstat -z: "add\tdel\tpath\0" or, for renames, "add\tdel\t\0old\0new\0"
    let mut it = nums
        .split(|b| *b == 0)
        .map(|s| String::from_utf8_lossy(s).into_owned());
    while let Some(rec) = it.next() {
        if rec.is_empty() {
            continue;
        }
        let mut f = rec.splitn(3, '\t');
        let add = f.next().and_then(|s| s.parse().ok());
        let del = f.next().and_then(|s| s.parse().ok());
        let path = match f.next() {
            Some(p) if !p.is_empty() => p.to_string(),
            _ => {
                let _old = it.next();
                it.next().unwrap_or_default()
            }
        };
        stats.insert(path, (add, del));
    }

    let mut files = Vec::new();
    let mut it = raw
        .split(|b| *b == 0)
        .map(|s| String::from_utf8_lossy(s).into_owned());
    while let Some(meta) = it.next() {
        let Some(meta) = meta.strip_prefix(':') else {
            continue;
        };
        let f: Vec<&str> = meta.split(' ').collect();
        if f.len() < 5 {
            continue;
        }
        let (old_oid, new_oid) = (f[2].to_string(), f[3].to_string());
        let letter = f[4].chars().next().unwrap_or('M').to_string();
        let (old_path, path) = if letter == "R" || letter == "C" {
            let old = it.next().unwrap_or_default();
            (Some(old), it.next().unwrap_or_default())
        } else {
            (None, it.next().unwrap_or_default())
        };
        let (additions, deletions) = stats.get(&path).copied().unwrap_or((None, None));
        files.push(CommitFile {
            binary: additions.is_none() && deletions.is_none() && stats.contains_key(&path),
            path,
            old_path,
            status: letter,
            additions,
            deletions,
            old_oid,
            new_oid,
        });
    }
    files
}

// ---- compare (branch / worktree vs a base) ----------------------------------------

const ZERO_OID: &str = "0000000000000000000000000000000000000000";

#[derive(Debug, Serialize)]
pub struct Compare {
    /// The ref compared against (e.g. origin/master).
    pub base: String,
    /// Where this branch forked from `base`: the diff starts here.
    pub merge_base: String,
    /// Commits on HEAD not on base / on base not on HEAD.
    pub ahead: u64,
    pub behind: u64,
    /// `merge_base..HEAD`, newest first (capped).
    pub commits: Vec<CommitSummary>,
    pub commits_truncated: bool,
    /// Changed files. With `include_worktree`, a `new_oid` of all zeros means
    /// "read the new side from the working tree".
    pub files: Vec<CommitFile>,
    pub include_worktree: bool,
}

/// What this branch (and, optionally, its uncommitted work) changed since it
/// forked from `base`: the review question for an agent's worktree.
pub fn compare(root: &Path, base: &str, include_worktree: bool) -> Result<Compare> {
    let base = check_ref(base)?;
    let merge_base = gitcli::run_string(root, &["merge-base", base, "HEAD"])
        .map_err(|_| Error::BadRequest(format!("{base} has no common history with HEAD")))?;
    let counts = gitcli::run_string(
        root,
        &[
            "rev-list",
            "--left-right",
            "--count",
            &format!("{base}...HEAD"),
        ],
    )?;
    let mut n = counts
        .split_whitespace()
        .map(|x| x.parse::<u64>().unwrap_or(0));
    let (behind, ahead) = (n.next().unwrap_or(0), n.next().unwrap_or(0));

    const MAX_COMMITS: usize = 300;
    let fmt = format!("--format={SUMMARY_FMT}");
    let range = format!("{merge_base}..HEAD");
    let max = format!("--max-count={}", MAX_COMMITS + 1);
    let mut commits = parse_summaries(&gitcli::run_string(
        root,
        &[
            "log",
            "--topo-order",
            "--decorate=full",
            &max,
            &fmt,
            &range,
            "--",
        ],
    )?);
    let commits_truncated = commits.len() > MAX_COMMITS;
    commits.truncate(MAX_COMMITS);

    let mut files = if include_worktree {
        // merge-base vs the working tree (tracked files), plus untracked ones
        let raw = gitcli::run(
            root,
            &[
                "diff",
                "--raw",
                "-z",
                "-M",
                "--no-abbrev",
                &merge_base,
                "--",
            ],
        )?;
        let nums = gitcli::run(root, &["diff", "--numstat", "-z", "-M", &merge_base, "--"])?;
        let mut files = parse_raw_numstat(&raw, &nums);
        let untracked = gitcli::run(root, &["ls-files", "--others", "--exclude-standard", "-z"])?;
        for p in untracked.split(|b| *b == 0).filter(|p| !p.is_empty()) {
            files.push(CommitFile {
                path: String::from_utf8_lossy(p).into_owned(),
                old_path: None,
                status: "A".into(),
                additions: None,
                deletions: None,
                binary: false,
                old_oid: ZERO_OID.into(),
                new_oid: ZERO_OID.into(),
            });
        }
        files
    } else {
        changed_files(root, Some(&merge_base), "HEAD")?
    };
    files.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(Compare {
        base: base.to_string(),
        merge_base,
        ahead,
        behind,
        commits,
        commits_truncated,
        files,
        include_worktree,
    })
}

/// A ref name or commit id safe to pass to git (no options, no ranges).
fn check_ref(r: &str) -> Result<&str> {
    let ok = !r.is_empty()
        && !r.starts_with('-')
        && !r.contains("..")
        && r.len() <= 256
        && r.chars()
            .all(|c| c.is_ascii_alphanumeric() || "._/-+@".contains(c));
    if ok {
        Ok(r)
    } else {
        Err(Error::BadRequest(format!("invalid ref: {r}")))
    }
}

/// The branch to compare against by default: origin/HEAD, else main/master.
pub fn default_base(root: &Path) -> Option<String> {
    if let Ok(s) = gitcli::run_string(
        root,
        &["symbolic-ref", "-q", "--short", "refs/remotes/origin/HEAD"],
    ) && !s.is_empty()
    {
        return Some(s);
    }
    ["origin/main", "origin/master", "main", "master"]
        .into_iter()
        .find(|r| gitcli::run(root, &["rev-parse", "--verify", "-q", r]).is_ok())
        .map(str::to_string)
}

/// Branches and tags matching `q` (11k refs in real repos: filtered here).
pub fn refs(root: &Path, q: &str, limit: usize) -> Result<Vec<RefLabel>> {
    let out = gitcli::run_string(
        root,
        &[
            "for-each-ref",
            "--sort=-committerdate",
            "--format=%(refname)",
            "refs/heads",
            "refs/remotes",
            "refs/tags",
        ],
    )?;
    let q = q.to_lowercase();
    let mut hits: Vec<RefLabel> = out
        .lines()
        .filter_map(classify_ref)
        .filter(|r| q.is_empty() || r.name.to_lowercase().contains(&q))
        .collect();
    // local branches first, then remote, then tags; recency kept within each
    hits.sort_by_key(|r| match r.kind {
        RefKind::Branch | RefKind::Head => 0,
        RefKind::Remote => 1,
        _ => 2,
    });
    hits.truncate(limit.clamp(1, 200));
    Ok(hits)
}

/// "refs/heads/x" / "refs/remotes/o/x" / "refs/tags/x" -> label.
fn classify_ref(full: &str) -> Option<RefLabel> {
    let (kind, name) = if let Some(n) = full.strip_prefix("refs/heads/") {
        (RefKind::Branch, n)
    } else if let Some(n) = full.strip_prefix("refs/remotes/") {
        if n.ends_with("/HEAD") {
            return None;
        }
        (RefKind::Remote, n)
    } else {
        (RefKind::Tag, full.strip_prefix("refs/tags/")?)
    };
    Some(RefLabel {
        name: name.to_string(),
        kind,
    })
}

/// Web URL of `origin` (https), for "open commit on GitHub / GitLab / CNB".
pub fn remote_web(root: &Path) -> Option<String> {
    let url = gitcli::run_string(root, &["remote", "get-url", "origin"]).ok()?;
    let url = url.trim().trim_end_matches(".git");
    let web = if let Some(rest) = url.strip_prefix("git@") {
        // git@host:owner/repo
        let (host, path) = rest.split_once(':')?;
        format!("https://{host}/{path}")
    } else if let Some(rest) = url.strip_prefix("ssh://") {
        let rest = rest.split_once('@').map_or(rest, |(_, r)| r);
        let (host, path) = rest.split_once('/')?;
        let host = host.split(':').next()?;
        format!("https://{host}/{path}")
    } else if url.starts_with("https://") || url.starts_with("http://") {
        // drop credentials
        let (scheme, rest) = url.split_once("://")?;
        let rest = rest.split_once('@').map_or(rest, |(_, r)| r);
        format!("{scheme}://{rest}")
    } else {
        return None;
    };
    Some(web)
}

#[derive(Debug, Serialize)]
pub struct CommitPatch {
    pub patch: String,
    pub truncated: bool,
}

/// Unified patch of a commit against its first parent, optionally one file.
pub fn commit_patch(root: &Path, sha: &str, path: Option<&str>) -> Result<CommitPatch> {
    let sha = check_sha(sha)?;
    let base = gitcli::run_string(root, &["rev-parse", &format!("{sha}^@")])?;
    let first = base.lines().next().map(str::to_string);
    let mut args = vec![
        "diff-tree",
        "-p",
        "-r",
        "-M",
        "--no-commit-id",
        "--no-color",
        "--no-ext-diff",
        "--full-index",
    ];
    args.extend(diff_base_args(first.as_deref(), sha));
    let validated;
    if let Some(p) = path {
        paths::join(root, p)?; // lexical check: it is a pathspec, not a disk path
        validated = p.to_string();
        args.extend(["--", validated.as_str()]);
    }
    let out = gitcli::run(root, &args)?;
    let truncated = out.len() > MAX_PATCH_BYTES;
    let bytes = if truncated {
        cut_at_file_boundary(&out)
    } else {
        &out[..]
    };
    Ok(CommitPatch {
        patch: String::from_utf8_lossy(bytes).into_owned(),
        truncated,
    })
}

/// Keep whole files only, so the patch still parses.
fn cut_at_file_boundary(patch: &[u8]) -> &[u8] {
    let window = &patch[..MAX_PATCH_BYTES];
    let marker = b"\ndiff --git ";
    window
        .windows(marker.len())
        .rposition(|w| w == marker)
        .map_or(window, |i| &patch[..i + 1])
}

// ---- file history -------------------------------------------------------------

#[derive(Debug, Serialize)]
pub struct FileHistoryEntry {
    #[serde(flatten)]
    pub commit: CommitSummary,
    /// The file's path in this commit (differs from today's path before a rename).
    pub path: String,
    pub status: String,
}

pub fn file_history(
    root: &Path,
    path: &str,
    skip: usize,
    limit: usize,
) -> Result<(Vec<FileHistoryEntry>, bool)> {
    paths::join(root, path)?;
    let limit = limit.clamp(1, 1000);
    let fmt = format!("--format={RS}{SUMMARY_FMT}");
    let (skip_s, n_s) = (
        format!("--skip={skip}"),
        format!("--max-count={}", limit + 1),
    );
    let out = gitcli::run_string(
        root,
        &[
            "log",
            "--follow",
            "-M",
            "--decorate=full",
            "--name-status",
            &skip_s,
            &n_s,
            &fmt,
            "HEAD",
            "--",
            path,
        ],
    )?;
    let mut entries = Vec::new();
    // each record: RS <summary> RS \n\n<status>\t<path>[\t<new path>]
    // output starts with RS, so the first split piece is empty
    let pieces: Vec<&str> = out.split(RS).skip(1).collect();
    for chunk in pieces.chunks(2).filter(|c| c.len() == 2) {
        let (head, files) = (chunk[0], chunk[1]);
        let Some(commit) = parse_summaries(&format!("{head}{RS}")).pop() else {
            continue;
        };
        let line = files.lines().find(|l| !l.trim().is_empty()).unwrap_or("");
        let cols: Vec<&str> = line.split('\t').collect();
        let status = cols
            .first()
            .map_or("M", |s| &s[..1.min(s.len())])
            .to_string();
        let file_path = cols.last().copied().unwrap_or(path).to_string();
        entries.push(FileHistoryEntry {
            commit,
            path: file_path,
            status,
        });
    }
    let more = entries.len() > limit;
    entries.truncate(limit);
    Ok((entries, more))
}

// ---- repository views: branches, tags, stashes, contributors ---------------------------

#[derive(Debug, Serialize)]
pub struct BranchInfo {
    pub name: String,
    pub sha: String,
    pub upstream: Option<String>,
    pub ahead: u64,
    pub behind: u64,
    /// The upstream branch was deleted on the remote.
    pub gone: bool,
    pub time: i64,
    pub subject: String,
    pub author: String,
    /// Checked out in this worktree.
    pub current: bool,
    /// Checked out in some worktree (path).
    pub worktree: Option<String>,
}

const BRANCH_FMT: &str = "--format=%(refname:short)%1f%(objectname)%1f%(upstream:short)%1f%(upstream:track,nobracket)%1f%(committerdate:unix)%1f%(contents:subject)%1f%(authorname)%1f%(HEAD)%1f%(worktreepath)";

fn parse_branches(out: &str) -> Vec<BranchInfo> {
    out.lines()
        .filter_map(|l| {
            let f: Vec<&str> = l.split('\x1f').collect();
            if f.len() < 9 {
                return None;
            }
            let (mut ahead, mut behind) = (0, 0);
            for part in f[3].split(", ") {
                if let Some(n) = part.strip_prefix("ahead ") {
                    ahead = n.parse().unwrap_or(0);
                } else if let Some(n) = part.strip_prefix("behind ") {
                    behind = n.parse().unwrap_or(0);
                }
            }
            Some(BranchInfo {
                name: f[0].to_string(),
                sha: f[1].to_string(),
                upstream: Some(f[2].to_string()).filter(|s| !s.is_empty()),
                ahead,
                behind,
                gone: f[3] == "gone",
                time: f[4].parse().unwrap_or(0),
                subject: f[5].to_string(),
                author: f[6].to_string(),
                current: f[7] == "*",
                worktree: Some(f[8].to_string()).filter(|s| !s.is_empty()),
            })
        })
        .collect()
}

/// Local branches, most recently committed first (with ahead / behind upstream).
pub fn branches(root: &Path) -> Result<Vec<BranchInfo>> {
    let out = gitcli::run_string(
        root,
        &[
            "for-each-ref",
            "--sort=-committerdate",
            BRANCH_FMT,
            "refs/heads",
        ],
    )?;
    Ok(parse_branches(&out))
}

/// Remote branches matching `q`, most recent first (thousands in real repos).
pub fn remote_branches(root: &Path, q: &str, limit: usize) -> Result<(Vec<BranchInfo>, usize)> {
    let out = gitcli::run_string(
        root,
        &[
            "for-each-ref",
            "--sort=-committerdate",
            BRANCH_FMT,
            "refs/remotes",
        ],
    )?;
    let q = q.to_lowercase();
    let all: Vec<BranchInfo> = parse_branches(&out)
        .into_iter()
        .filter(|b| !b.name.ends_with("/HEAD") && b.name.contains('/'))
        .filter(|b| q.is_empty() || b.name.to_lowercase().contains(&q))
        .collect();
    let total = all.len();
    Ok((all.into_iter().take(limit.clamp(1, 500)).collect(), total))
}

#[derive(Debug, Serialize)]
pub struct TagInfo {
    pub name: String,
    /// The commit the tag points at.
    pub sha: String,
    pub time: i64,
    pub subject: String,
    pub annotated: bool,
}

pub fn tags(root: &Path, q: &str, limit: usize) -> Result<(Vec<TagInfo>, usize)> {
    let out = gitcli::run_string(
        root,
        &[
            "for-each-ref",
            "--sort=-creatordate",
            "--format=%(refname:short)%1f%(objectname)%1f%(*objectname)%1f%(creatordate:unix)%1f%(contents:subject)",
            "refs/tags",
        ],
    )?;
    let q = q.to_lowercase();
    let all: Vec<TagInfo> = out
        .lines()
        .filter_map(|l| {
            let f: Vec<&str> = l.split('\x1f').collect();
            if f.len() < 5 {
                return None;
            }
            let annotated = !f[2].is_empty();
            Some(TagInfo {
                name: f[0].to_string(),
                sha: if annotated { f[2] } else { f[1] }.to_string(),
                time: f[3].parse().unwrap_or(0),
                subject: f[4].to_string(),
                annotated,
            })
        })
        .filter(|t| q.is_empty() || t.name.to_lowercase().contains(&q))
        .collect();
    let total = all.len();
    Ok((all.into_iter().take(limit.clamp(1, 500)).collect(), total))
}

#[derive(Debug, Serialize)]
pub struct StashInfo {
    /// stash@{n}
    pub name: String,
    /// The stash commit; its first parent is the base, so commit views work on it.
    pub sha: String,
    pub message: String,
    pub time: i64,
}

pub fn stashes(root: &Path) -> Result<Vec<StashInfo>> {
    let out = gitcli::run_string(root, &["stash", "list", "--format=%gd%x1f%H%x1f%gs%x1f%ct"])?;
    Ok(out
        .lines()
        .filter_map(|l| {
            let f: Vec<&str> = l.split('\x1f').collect();
            (f.len() >= 4).then(|| StashInfo {
                name: f[0].to_string(),
                sha: f[1].to_string(),
                message: f[2].to_string(),
                time: f[3].parse().unwrap_or(0),
            })
        })
        .collect())
}

#[derive(Debug, Serialize)]
pub struct Contributor {
    pub name: String,
    pub email: String,
    pub commits: u64,
    pub first: i64,
    pub last: i64,
}

/// Authors of the current branch's history (mailmap applied), most commits first.
pub fn contributors(root: &Path, days: Option<u32>) -> Result<Vec<Contributor>> {
    let since = days.map(|d| format!("--since={d}.days"));
    let mut args = vec!["log", "--use-mailmap", "--format=%aN%x1f%aE%x1f%at"];
    if let Some(s) = since.as_deref() {
        args.push(s);
    }
    args.extend(["HEAD", "--"]);
    let out = gitcli::run_string(root, &args)?;
    let mut by: HashMap<String, Contributor> = HashMap::new();
    for l in out.lines() {
        let f: Vec<&str> = l.split('\x1f').collect();
        if f.len() < 3 {
            continue;
        }
        let t: i64 = f[2].parse().unwrap_or(0);
        let key = f[1].to_lowercase();
        let c = by.entry(key).or_insert_with(|| Contributor {
            name: f[0].to_string(),
            email: f[1].to_string(),
            commits: 0,
            first: t,
            last: t,
        });
        c.commits += 1;
        c.first = c.first.min(t);
        c.last = c.last.max(t);
    }
    let mut list: Vec<Contributor> = by.into_values().collect();
    list.sort_by(|a, b| b.commits.cmp(&a.commits).then(b.last.cmp(&a.last)));
    Ok(list)
}

// ---- line history ------------------------------------------------------------------

/// Commits that changed lines `start..=end` of `path` (as the file is now),
/// following the lines through edits: WebStorm "Show History for Selection",
/// GitLens "Line History".
pub fn line_history(root: &Path, path: &str, start: u32, end: u32) -> Result<Vec<CommitSummary>> {
    paths::join(root, path)?;
    if start == 0 || end < start {
        return Err(Error::BadRequest("invalid line range".into()));
    }
    let range = format!("-L{start},{end}:{path}");
    let fmt = format!("--format={SUMMARY_FMT}");
    let out = gitcli::run_string(
        root,
        &[
            "log",
            "--no-patch",
            "--decorate=full",
            "--max-count=200",
            &fmt,
            &range,
            "HEAD",
        ],
    )?;
    Ok(parse_summaries(&out))
}

// ---- upstream --------------------------------------------------------------------

#[derive(Debug, Serialize)]
pub struct UpstreamStatus {
    pub upstream: String,
    /// Local commits not pushed / upstream commits not pulled.
    pub ahead: u64,
    pub behind: u64,
}

pub fn upstream_status(root: &Path) -> Option<UpstreamStatus> {
    let up = upstream(root)?;
    let counts = gitcli::run_string(
        root,
        &["rev-list", "--left-right", "--count", "@{upstream}...HEAD"],
    )
    .ok()?;
    let mut n = counts
        .split_whitespace()
        .map(|x| x.parse::<u64>().unwrap_or(0));
    let behind = n.next()?;
    let ahead = n.next()?;
    Some(UpstreamStatus {
        upstream: up,
        ahead,
        behind,
    })
}

// ---- blame ----------------------------------------------------------------------

#[derive(Debug, Serialize)]
pub struct BlameCommit {
    pub author: String,
    pub time: i64,
    pub summary: String,
    /// All zeros: not committed yet.
    pub uncommitted: bool,
}

#[derive(Debug, Serialize)]
pub struct Blame {
    pub commits: HashMap<String, BlameCommit>,
    /// `[start_line (1-based), line_count, sha]`, covering the file in order.
    pub ranges: Vec<(u32, u32, String)>,
}

/// Blame of the working-tree file (uncommitted lines included).
pub fn blame(root: &Path, path: &str) -> Result<Blame> {
    paths::join(root, path)?;
    let out = gitcli::run_string(root, &["blame", "--porcelain", "-w", "--", path])?;
    Ok(parse_blame(&out))
}

fn parse_blame(out: &str) -> Blame {
    let mut commits: HashMap<String, BlameCommit> = HashMap::new();
    let mut ranges: Vec<(u32, u32, String)> = Vec::new();
    let mut current: Option<(String, u32)> = None; // sha, final line
    let mut pending = BlameCommit {
        author: String::new(),
        time: 0,
        summary: String::new(),
        uncommitted: false,
    };

    for line in out.lines() {
        if let Some(_content) = line.strip_prefix('\t') {
            if let Some((sha, ln)) = current.take() {
                if !commits.contains_key(&sha) {
                    let uncommitted = sha.bytes().all(|b| b == b'0');
                    commits.insert(
                        sha.clone(),
                        BlameCommit {
                            uncommitted,
                            ..std::mem::replace(
                                &mut pending,
                                BlameCommit {
                                    author: String::new(),
                                    time: 0,
                                    summary: String::new(),
                                    uncommitted: false,
                                },
                            )
                        },
                    );
                }
                match ranges.last_mut() {
                    Some((start, count, s)) if *s == sha && *start + *count == ln => *count += 1,
                    _ => ranges.push((ln, 1, sha)),
                }
            }
            continue;
        }
        let mut parts = line.split(' ');
        let first = parts.next().unwrap_or("");
        if first.len() == 40 && first.bytes().all(|b| b.is_ascii_hexdigit()) {
            let _orig = parts.next();
            let fin: u32 = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0);
            current = Some((first.to_string(), fin));
        } else if let Some(v) = line.strip_prefix("author ") {
            pending.author = v.to_string();
        } else if let Some(v) = line.strip_prefix("author-time ") {
            pending.time = v.parse().unwrap_or(0);
        } else if let Some(v) = line.strip_prefix("summary ") {
            pending.summary = v.to_string();
        }
    }
    Blame { commits, ranges }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_full_decorations() {
        let r = parse_refs(
            "HEAD -> refs/heads/main, refs/remotes/origin/main, refs/remotes/origin/HEAD, tag: refs/tags/v1.2",
        );
        let kinds: Vec<_> = r.iter().map(|x| (x.name.as_str(), x.kind)).collect();
        assert_eq!(
            kinds,
            vec![
                ("main", RefKind::Head),
                ("origin/main", RefKind::Remote),
                ("v1.2", RefKind::Tag)
            ]
        );
    }

    #[test]
    fn parses_summary_with_separators_in_subject() {
        let out = format!("abc{FS}p1 p2{FS}Ann{FS}a@b{FS}1700000000{FS}{FS}fix: a | b, c{RS}\n");
        let c = &parse_summaries(&out)[0];
        assert_eq!(c.parents, vec!["p1", "p2"]);
        assert_eq!(c.subject, "fix: a | b, c");
        assert!(c.refs.is_empty());
    }

    #[test]
    fn merges_blame_ranges() {
        let sha = "a".repeat(40);
        let other = "b".repeat(40);
        let out = format!(
            "{sha} 1 1 2\nauthor Ann\nauthor-time 10\nsummary first\nfilename f\n\tline1\n{sha} 2 2\n\tline2\n{other} 3 3 1\nauthor Bob\nauthor-time 20\nsummary second\nfilename f\n\tline3\n"
        );
        let b = parse_blame(&out);
        assert_eq!(b.ranges, vec![(1, 2, sha.clone()), (3, 1, other.clone())]);
        assert_eq!(b.commits[&sha].author, "Ann");
        assert_eq!(b.commits[&other].summary, "second");
    }
}
