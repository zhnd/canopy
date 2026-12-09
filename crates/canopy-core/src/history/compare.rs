//! The worktree (or its branch) against a base, counted from where they forked.

use std::path::Path;

use serde::Serialize;

use super::*;
use crate::{Result, gitcli};

const ZERO_OID: &str = "0000000000000000000000000000000000000000";

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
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
