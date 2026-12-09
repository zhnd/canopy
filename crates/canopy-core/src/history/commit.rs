//! One commit: its details, changed files and patch.

use std::collections::HashMap;
use std::path::Path;

use serde::Serialize;

use super::*;
use crate::{Result, gitcli, paths};

/// Patches above this size are cut (a vendored blob in one commit must not
/// freeze the browser).
const MAX_PATCH_BYTES: usize = 6 * 1024 * 1024;

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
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

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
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

pub(super) fn changed_files(root: &Path, base: Option<&str>, sha: &str) -> Result<Vec<CommitFile>> {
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
pub(super) fn parse_raw_numstat(raw: &[u8], nums: &[u8]) -> Vec<CommitFile> {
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

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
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
