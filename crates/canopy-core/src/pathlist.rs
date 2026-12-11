//! The whole worktree as a flat, presorted path list for `@pierre/trees`.
//!
//! The walk is parallel (ignore's walker, honoring all .gitignore files), and
//! the sort reproduces @pierre/trees' default comparator so the page can use
//! `preparePresortedFileTreeInput` and skip sorting entirely.

use std::cmp::Ordering;
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering as AtomicOrdering};

use ignore::{WalkBuilder, WalkState};
use parking_lot::Mutex;
use serde::Serialize;

use crate::{Result, paths, worktree};

/// Stop collecting beyond this many entries; the client shows a notice.
pub const MAX_PATHS: usize = 300_000;

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
pub struct PathList {
    /// Files as `a/b.rs`; empty directories as `a/empty/` (trailing slash).
    pub paths: Vec<String>,
    pub truncated: bool,
}

pub fn list_all(root: &Path) -> Result<PathList> {
    let collected: Mutex<Vec<(String, bool)>> = Mutex::new(Vec::with_capacity(4096));
    let count = AtomicUsize::new(0);
    let truncated = AtomicBool::new(false);

    WalkBuilder::new(root)
        .hidden(false)
        .follow_links(false)
        // a plain folder's .gitignore files still hide what they list
        .require_git(worktree::in_repository(root))
        .filter_entry(|e| e.file_name() != ".git")
        .build_parallel()
        .run(|| {
            // Per-thread buffer, flushed in batches and on drop, to keep lock traffic low.
            let mut local = FlushOnDrop {
                buf: Vec::with_capacity(1024),
                into: &collected,
            };
            let count = &count;
            let truncated = &truncated;
            Box::new(move |item| {
                let Ok(entry) = item else {
                    return WalkState::Continue;
                };
                if entry.depth() == 0 {
                    return WalkState::Continue;
                }
                if count.fetch_add(1, AtomicOrdering::Relaxed) >= MAX_PATHS {
                    truncated.store(true, AtomicOrdering::Relaxed);
                    return WalkState::Quit;
                }
                let is_dir = entry.file_type().is_some_and(|t| t.is_dir());
                if let Some(rel) = paths::to_rel(root, entry.path()) {
                    local.buf.push((rel, is_dir));
                }
                if local.buf.len() >= 1024 {
                    local.flush();
                }
                WalkState::Continue
            })
        });
    let entries = collected.into_inner();
    Ok(build(entries, truncated.load(AtomicOrdering::Relaxed)))
}

struct FlushOnDrop<'a> {
    buf: Vec<(String, bool)>,
    into: &'a Mutex<Vec<(String, bool)>>,
}

impl FlushOnDrop<'_> {
    fn flush(&mut self) {
        self.into.lock().append(&mut self.buf);
    }
}

impl Drop for FlushOnDrop<'_> {
    fn drop(&mut self) {
        self.flush();
    }
}

fn build(entries: Vec<(String, bool)>, truncated: bool) -> PathList {
    // Directories that contain anything are implied by their children; only
    // empty directories need an explicit `dir/` entry.
    let mut has_child = std::collections::HashSet::new();
    for (p, _) in &entries {
        if let Some((parent, _)) = p.rsplit_once('/') {
            has_child.insert(parent.to_string());
        }
    }
    let mut keyed: Vec<Entry> = entries
        .into_iter()
        .filter(|(p, is_dir)| !*is_dir || !has_child.contains(p))
        .map(|(p, is_dir)| Entry::new(p, is_dir))
        .collect();
    keyed.sort_unstable_by(compare_entries);
    let paths = keyed
        .into_iter()
        .map(|e| {
            if e.is_dir {
                format!("{}/", e.path)
            } else {
                e.path
            }
        })
        .collect();
    PathList { paths, truncated }
}

// ---- @pierre/trees default comparator ------------------------------------
// Directories before files at every level; segments compared case-insensitively
// with natural number ordering; ties broken by the raw segment.

#[derive(Debug, PartialEq, Eq)]
enum Token {
    Text(String),
    Num(u64),
}

struct SegKey {
    raw_end: usize, // byte range of the segment in `Entry::path`
    raw_start: usize,
    lower: String,
    tokens: Vec<Token>,
}

struct Entry {
    path: String,
    is_dir: bool,
    segs: Vec<SegKey>,
}

impl Entry {
    fn new(path: String, is_dir: bool) -> Self {
        let mut segs = Vec::new();
        let mut start = 0;
        for seg in path.split('/') {
            let lower = seg.to_lowercase();
            segs.push(SegKey {
                raw_start: start,
                raw_end: start + seg.len(),
                tokens: natural_tokens(&lower),
                lower,
            });
            start += seg.len() + 1;
        }
        Self { path, is_dir, segs }
    }

    fn raw(&self, i: usize) -> &str {
        &self.path[self.segs[i].raw_start..self.segs[i].raw_end]
    }

    /// 1 = directory-like at this depth, 0 = file.
    fn kind_at(&self, depth: usize) -> u8 {
        if depth != self.segs.len() - 1 || self.is_dir {
            1
        } else {
            0
        }
    }
}

fn natural_tokens(s: &str) -> Vec<Token> {
    let mut out = Vec::new();
    let b = s.as_bytes();
    let (mut i, mut start) = (0, 0);
    while i < b.len() {
        while i < b.len() && !b[i].is_ascii_digit() {
            i += 1;
        }
        if i >= b.len() {
            break;
        }
        if i > start {
            out.push(Token::Text(s[start..i].to_string()));
        }
        let mut n: u64 = 0;
        while i < b.len() && b[i].is_ascii_digit() {
            n = n.saturating_mul(10).saturating_add(u64::from(b[i] - b'0'));
            i += 1;
        }
        out.push(Token::Num(n));
        start = i;
    }
    if start < b.len() || out.is_empty() {
        out.push(Token::Text(s[start..].to_string()));
    }
    out
}

fn compare_tokens(a: &[Token], b: &[Token]) -> Ordering {
    for (x, y) in a.iter().zip(b) {
        if x == y {
            continue;
        }
        let o = match (x, y) {
            (Token::Num(m), Token::Num(n)) => m.cmp(n),
            // JS compares String(token): numbers stringify to their digits
            _ => token_str(x).cmp(&token_str(y)),
        };
        if o != Ordering::Equal {
            return o;
        }
    }
    a.len().cmp(&b.len())
}

fn token_str(t: &Token) -> std::borrow::Cow<'_, str> {
    match t {
        Token::Text(s) => s.into(),
        Token::Num(n) => n.to_string().into(),
    }
}

fn compare_segments(a: &SegKey, b: &SegKey) -> Ordering {
    let plain = |k: &SegKey| k.tokens.len() == 1 && matches!(k.tokens[0], Token::Text(_));
    if plain(a) && plain(b) {
        return a.lower.cmp(&b.lower);
    }
    compare_tokens(&a.tokens, &b.tokens).then_with(|| a.lower.cmp(&b.lower))
}

fn compare_entries(a: &Entry, b: &Entry) -> Ordering {
    let shared = a.segs.len().min(b.segs.len());
    for d in 0..shared {
        let (ra, rb) = (a.raw(d), b.raw(d));
        if ra == rb {
            continue;
        }
        let (ka, kb) = (a.kind_at(d), b.kind_at(d));
        if ka != kb {
            return kb.cmp(&ka); // directories first
        }
        return compare_segments(&a.segs[d], &b.segs[d]).then_with(|| ra.cmp(rb));
    }
    a.segs
        .len()
        .cmp(&b.segs.len())
        .then_with(|| b.is_dir.cmp(&a.is_dir))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sorted(input: &[(&str, bool)]) -> Vec<String> {
        build(
            input.iter().map(|(p, d)| (p.to_string(), *d)).collect(),
            false,
        )
        .paths
    }

    #[test]
    fn dirs_first_natural_case_insensitive() {
        let out = sorted(&[
            ("b.rs", false),
            ("src", true),
            ("src/file10.rs", false),
            ("src/file2.rs", false),
            ("Src2", true),
            ("README.md", false),
            ("a.rs", false),
            ("empty", true),
        ]);
        assert_eq!(
            out,
            vec![
                "empty/",
                "src/file2.rs",
                "src/file10.rs",
                "Src2/",
                "a.rs",
                "b.rs",
                "README.md"
            ]
        );
    }
}
