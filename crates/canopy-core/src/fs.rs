//! Read-only filesystem access: one directory level at a time, file contents with limits.

use std::fs;
use std::io::Read;
use std::path::Path;

use ignore::WalkBuilder;
use serde::Serialize;

use crate::{Error, Result, paths};

/// Files larger than this are not sent to the browser.
pub const MAX_TEXT_BYTES: u64 = 4 * 1024 * 1024;
/// How much of a file is sniffed for NUL bytes to decide "binary".
const SNIFF_BYTES: usize = 8 * 1024;

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
#[serde(rename_all = "snake_case")]
pub enum EntryKind {
    Dir,
    File,
    Symlink,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
pub struct DirEntry {
    pub name: String,
    /// Root-relative path, `/`-separated.
    pub path: String,
    pub kind: EntryKind,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum FileContent {
    Text { size: u64, content: String },
    Binary { size: u64 },
    TooLarge { size: u64, limit: u64 },
}

/// List one directory level, honoring .gitignore / .git/info/exclude.
/// Dirs first, then case-insensitive name order.
pub fn list_dir(root: &Path, rel: &str) -> Result<Vec<DirEntry>> {
    let dir = paths::resolve_existing(root, rel)?;
    let mut entries = Vec::new();
    let walker = WalkBuilder::new(&dir)
        .max_depth(Some(1))
        .hidden(false) // show dotfiles; only gitignored paths are hidden
        .follow_links(false)
        .filter_entry(|e| e.file_name() != ".git")
        .build();
    for item in walker {
        let Ok(entry) = item else { continue };
        if entry.depth() == 0 {
            continue;
        }
        let Some(ft) = entry.file_type() else {
            continue;
        };
        let kind = if ft.is_symlink() {
            EntryKind::Symlink
        } else if ft.is_dir() {
            EntryKind::Dir
        } else {
            EntryKind::File
        };
        let Some(path) = paths::to_rel(root, entry.path()) else {
            continue;
        };
        entries.push(DirEntry {
            name: entry.file_name().to_string_lossy().into_owned(),
            path,
            kind,
        });
    }
    entries.sort_by(|a, b| {
        let a_dir = matches!(a.kind, EntryKind::Dir);
        let b_dir = matches!(b.kind, EntryKind::Dir);
        b_dir
            .cmp(&a_dir)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Ok(entries)
}

/// Largest file served as is for a preview (images, PDFs).
pub const MAX_RAW_BYTES: u64 = 50 * 1024 * 1024;

/// A file's bytes, for previews; refused past [`MAX_RAW_BYTES`].
pub fn read_raw(root: &Path, rel: &str) -> Result<Vec<u8>> {
    let path = paths::resolve_existing(root, rel)?;
    let meta = fs::metadata(&path)?;
    if !meta.is_file() {
        return Err(Error::BadRequest(format!("not a file: {rel}")));
    }
    if meta.len() > MAX_RAW_BYTES {
        return Err(Error::BadRequest(format!(
            "too large to preview: {} bytes (limit {MAX_RAW_BYTES})",
            meta.len()
        )));
    }
    Ok(fs::read(&path)?)
}

pub fn read_file(root: &Path, rel: &str) -> Result<FileContent> {
    let path = paths::resolve_existing(root, rel)?;
    read_path(&path)
}

/// Read a path already validated by the caller (or `None` if it is gone).
pub(crate) fn read_path(path: &Path) -> Result<FileContent> {
    let size = fs::metadata(path)?.len();
    if size > MAX_TEXT_BYTES {
        // still sniff, so a huge binary is reported as binary
        let mut head = vec![0u8; SNIFF_BYTES];
        let n = fs::File::open(path)?.read(&mut head)?;
        if head[..n].contains(&0) {
            return Ok(FileContent::Binary { size });
        }
        return Ok(FileContent::TooLarge {
            size,
            limit: MAX_TEXT_BYTES,
        });
    }
    Ok(classify(fs::read(path)?))
}

pub(crate) fn classify(bytes: Vec<u8>) -> FileContent {
    let size = bytes.len() as u64;
    if size > MAX_TEXT_BYTES {
        return FileContent::TooLarge {
            size,
            limit: MAX_TEXT_BYTES,
        };
    }
    if bytes[..bytes.len().min(SNIFF_BYTES)].contains(&0) {
        return FileContent::Binary { size };
    }
    let content = match String::from_utf8(bytes) {
        Ok(s) => s, // zero-copy in the common case
        Err(e) => String::from_utf8_lossy(e.as_bytes()).into_owned(),
    };
    FileContent::Text { size, content }
}
