//! Change list (HEAD vs working tree, staged + unstaged + untracked) and per-file diffs.
//!
//! The diff itself is computed and rendered in the browser (@pierre/diffs);
//! the server only supplies both sides of the file.

use std::path::Path;

use serde::Serialize;

use crate::fs::{FileContent, classify, read_path};
use crate::{Error, Result, gitcli, paths};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, ts_rs::TS)]
#[ts(export)]
#[serde(rename_all = "snake_case")]
pub enum ChangeKind {
    Added,
    Modified,
    Deleted,
    Renamed,
    Copied,
    TypeChanged,
    Untracked,
    Conflicted,
}

#[derive(Debug, Clone, Serialize, ts_rs::TS)]
#[ts(export)]
pub struct Change {
    pub path: String,
    pub old_path: Option<String>,
    pub kind: ChangeKind,
    pub staged: bool,
    pub unstaged: bool,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
pub struct FileDiff {
    pub path: String,
    pub old_path: Option<String>,
    /// `None` = file absent on that side (added / deleted).
    pub old: Option<FileContent>,
    pub new: Option<FileContent>,
}

pub fn status(root: &Path) -> Result<Vec<Change>> {
    let out = gitcli::run(
        root,
        &["status", "--porcelain=v2", "-z", "--untracked-files=all"],
    )?;
    let mut changes = parse_status_v2(&out);
    changes.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(changes)
}

/// Both sides of one file: HEAD blob (via gix, no process spawn) and the working-tree file.
pub fn diff(
    repo: &gix::Repository,
    root: &Path,
    rel: &str,
    old_rel: Option<&str>,
) -> Result<FileDiff> {
    let old_lookup = old_rel.unwrap_or(rel);
    paths::join(root, old_lookup)?; // lexical validation only; it is a tree path, not a disk path
    let old = head_blob(repo, old_lookup)?.map(classify);
    let new = match paths::resolve(root, rel)? {
        Some(p) if p.is_file() => Some(read_path(&p)?),
        _ => None,
    };
    Ok(FileDiff {
        path: rel.to_string(),
        old_path: old_rel.map(str::to_string),
        old,
        new,
    })
}

fn head_blob(repo: &gix::Repository, rel: &str) -> Result<Option<Vec<u8>>> {
    let Ok(commit) = repo.head_commit() else {
        return Ok(None); // unborn HEAD: everything is new
    };
    let tree = commit.tree().map_err(Error::git)?;
    let Some(entry) = tree.lookup_entry_by_path(rel).map_err(Error::git)? else {
        return Ok(None);
    };
    if !entry.mode().is_blob() {
        return Ok(None);
    }
    let object = entry.object().map_err(Error::git)?;
    Ok(Some(object.detach().data))
}

fn parse_status_v2(out: &[u8]) -> Vec<Change> {
    let mut changes = Vec::new();
    let mut records = out.split(|b| *b == 0).peekable();
    while let Some(rec) = records.next() {
        if rec.is_empty() {
            continue;
        }
        let line = String::from_utf8_lossy(rec);
        let mut chars = line.chars();
        match chars.next() {
            Some('1') => {
                // 1 XY sub mH mI mW hH hI <path>
                let parts: Vec<&str> = line.splitn(9, ' ').collect();
                if parts.len() == 9 {
                    changes.push(ordinary(parts[1], parts[8], None));
                }
            }
            Some('2') => {
                // 2 XY sub mH mI mW hH hI Xscore <path>\0<origPath>
                let parts: Vec<&str> = line.splitn(10, ' ').collect();
                let orig = records
                    .next()
                    .map(|o| String::from_utf8_lossy(o).into_owned());
                if parts.len() == 10 {
                    changes.push(ordinary(parts[1], parts[9], orig));
                }
            }
            Some('u') => {
                // u XY sub m1 m2 m3 mW h1 h2 h3 <path>
                let parts: Vec<&str> = line.splitn(11, ' ').collect();
                if parts.len() == 11 {
                    changes.push(Change {
                        path: parts[10].to_string(),
                        old_path: None,
                        kind: ChangeKind::Conflicted,
                        staged: true,
                        unstaged: true,
                    });
                }
            }
            Some('?') => changes.push(Change {
                path: line[2..].to_string(),
                old_path: None,
                kind: ChangeKind::Untracked,
                staged: false,
                unstaged: true,
            }),
            _ => {} // headers ('#') and ignored ('!')
        }
    }
    changes
}

fn ordinary(xy: &str, path: &str, old_path: Option<String>) -> Change {
    let mut it = xy.chars();
    let x = it.next().unwrap_or('.');
    let y = it.next().unwrap_or('.');
    let has = |c: char| x == c || y == c;
    let kind = if x == 'R' {
        ChangeKind::Renamed
    } else if x == 'C' {
        ChangeKind::Copied
    } else if has('A') {
        ChangeKind::Added
    } else if has('D') {
        ChangeKind::Deleted
    } else if has('T') {
        ChangeKind::TypeChanged
    } else {
        ChangeKind::Modified
    };
    Change {
        path: path.to_string(),
        old_path,
        kind,
        staged: x != '.',
        unstaged: y != '.',
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_v2_records() {
        let raw = b"1 .M N... 100644 100644 100644 aaa bbb src/main.rs\0\
1 A. N... 000000 100644 100644 000 ccc new file.rs\0\
2 R. N... 100644 100644 100644 ddd ddd R100 b.rs\0a.rs\0\
u UU N... 100644 100644 100644 100644 e f g conflict.rs\0\
? untracked dir/x.txt\0";
        let c = parse_status_v2(raw);
        assert_eq!(c.len(), 5);
        assert_eq!(c[0].kind, ChangeKind::Modified);
        assert!(!c[0].staged && c[0].unstaged);
        assert_eq!(c[1].path, "new file.rs");
        assert_eq!(c[1].kind, ChangeKind::Added);
        assert_eq!(c[2].kind, ChangeKind::Renamed);
        assert_eq!(c[2].old_path.as_deref(), Some("a.rs"));
        assert_eq!(c[3].kind, ChangeKind::Conflicted);
        assert_eq!(c[4].path, "untracked dir/x.txt");
    }
}
