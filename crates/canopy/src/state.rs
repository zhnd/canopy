//! What the app remembers between runs: one JSON file per store of the page
//! (projects, settings, open tabs, review marks...) in the app's data folder,
//! `state/<name>.json`.
//!
//! The page loads them all with one call at start, then saves a store each
//! time it changes. Saves are kept in memory and written shortly after, all
//! at once (a store can change many times a second while the user works),
//! and when the app quits. Each file is written whole to a temporary file,
//! then renamed over the old one, so a crash never leaves half a file.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::mpsc::{self, RecvTimeoutError};
use std::time::Duration;

use parking_lot::Mutex;
use serde::Serialize;
use tauri::{AppHandle, Emitter, State, Webview};

use crate::error::{CommandError, CommandResult};

/// How long a save waits for more saves before the files are written.
const WRITE_DELAY: Duration = Duration::from_millis(300);

pub struct StateFiles {
    dir: PathBuf,
    values: Mutex<HashMap<String, String>>,
    dirty: Mutex<HashSet<String>>,
    /// One write at a time: the writer, a flush before a restart, the last one at exit.
    writing: Mutex<()>,
    wake: mpsc::Sender<()>,
}

impl StateFiles {
    /// Read every store from `dir` and start the writer.
    pub fn open(dir: PathBuf) -> Arc<Self> {
        let values = read_all(&dir);
        let (tx, rx) = mpsc::channel();
        let files = Arc::new(Self {
            dir,
            values: Mutex::new(values),
            dirty: Mutex::default(),
            writing: Mutex::default(),
            wake: tx,
        });
        let writer = Arc::downgrade(&files);
        std::thread::Builder::new()
            .name("state-writer".into())
            .spawn(move || {
                // wait for a save, then for a quiet moment, then write everything pending
                while rx.recv().is_ok() {
                    loop {
                        match rx.recv_timeout(WRITE_DELAY) {
                            Ok(()) => continue,
                            Err(RecvTimeoutError::Timeout) => break,
                            Err(RecvTimeoutError::Disconnected) => return,
                        }
                    }
                    match writer.upgrade() {
                        Some(files) => files.flush(),
                        None => return,
                    }
                }
            })
            .expect("spawn state writer");
        files
    }

    /// Write every store saved since the last write. Called by the writer and
    /// when the app quits.
    pub fn flush(&self) {
        let _one = self.writing.lock();
        let names: Vec<String> = self.dirty.lock().drain().collect();
        for name in names {
            let value = self.values.lock().get(&name).cloned();
            let path = self.dir.join(format!("{name}.json"));
            let result = match value {
                Some(v) => write_atomic(&path, &pretty(&v)),
                None => std::fs::remove_file(&path).or_else(|e| match e.kind() {
                    std::io::ErrorKind::NotFound => Ok(()),
                    _ => Err(e),
                }),
            };
            if let Err(e) = result {
                tracing::error!("saving {}: {e}", path.display());
            }
        }
    }

    fn set(&self, name: String, value: Option<String>) {
        match value {
            Some(v) => self.values.lock().insert(name.clone(), v),
            None => self.values.lock().remove(&name),
        };
        self.dirty.lock().insert(name);
        let _ = self.wake.send(());
    }
}

fn read_all(dir: &Path) -> HashMap<String, String> {
    let mut values = HashMap::new();
    let Ok(entries) = std::fs::read_dir(dir) else {
        return values;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Some(name) = path
            .file_name()
            .and_then(|n| n.to_str())
            .and_then(|n| n.strip_suffix(".json"))
            .filter(|n| valid_name(n))
        else {
            continue;
        };
        match std::fs::read_to_string(&path) {
            // a file edited by hand into invalid JSON is left alone; the store starts from its defaults
            Ok(text) if serde_json::from_str::<serde_json::Value>(&text).is_ok() => {
                values.insert(name.to_owned(), text);
            }
            Ok(_) => tracing::warn!("ignoring {}: not valid JSON", path.display()),
            Err(e) => tracing::warn!("reading {}: {e}", path.display()),
        }
    }
    values
}

/// Indented, so the files can be read and edited by hand.
fn pretty(json: &str) -> String {
    serde_json::from_str::<serde_json::Value>(json)
        .and_then(|v| serde_json::to_string_pretty(&v))
        .map(|mut s| {
            s.push('\n');
            s
        })
        .unwrap_or_else(|_| json.to_owned())
}

/// Write the whole file next to its place, then move it there.
pub fn write_atomic(path: &Path, contents: &str) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, contents)?;
    std::fs::rename(&tmp, path)
}

/// Store names become file names: letters, digits and dashes only.
fn valid_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 64
        && name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
}

fn check_name(name: &str) -> CommandResult<()> {
    if valid_name(name) {
        Ok(())
    } else {
        Err(CommandError::bad_request(format!(
            "invalid store name: {name}"
        )))
    }
}

/// Every saved store, by name, as the JSON the page saved.
#[tauri::command]
pub fn state_load(files: State<'_, Arc<StateFiles>>) -> HashMap<String, String> {
    files.values.lock().clone()
}

/// One saved store, read again after another window changed it.
#[tauri::command]
pub fn state_get(files: State<'_, Arc<StateFiles>>, name: String) -> Option<String> {
    files.values.lock().get(&name).cloned()
}

/// Told to every window when one saves a store: the windows that share it
/// (`source` is the one that saved) read it again.
#[derive(Clone, Serialize)]
struct StateChanged<'a> {
    name: &'a str,
    source: &'a str,
}

/// Save a store. Like the other state commands it is not `async`: Tauri runs
/// those on the main thread one after another, in the order the page sent
/// them, so an older save never lands after a newer one (async commands
/// would run side by side). Each is a map update and a small parse.
#[tauri::command]
pub fn state_set(
    app: AppHandle,
    webview: Webview,
    files: State<'_, Arc<StateFiles>>,
    name: String,
    value: String,
) -> CommandResult<()> {
    check_name(&name)?;
    if serde_json::from_str::<serde_json::Value>(&value).is_err() {
        return Err(CommandError::bad_request(format!("{name}: not valid JSON")));
    }
    files.set(name.clone(), Some(value));
    let _ = app.emit(
        "state-changed",
        StateChanged {
            name: &name,
            source: webview.label(),
        },
    );
    Ok(())
}

#[tauri::command]
pub fn state_remove(files: State<'_, Arc<StateFiles>>, name: String) -> CommandResult<()> {
    check_name(&name)?;
    files.set(name, None);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_cannot_leave_the_folder() {
        assert!(valid_name("changes-reviewed"));
        assert!(valid_name("git-view"));
        assert!(!valid_name(""));
        assert!(!valid_name("../x"));
        assert!(!valid_name("a/b"));
        assert!(!valid_name("a.b"));
    }

    #[test]
    fn saves_reach_the_disk_and_load_again() {
        let dir = std::env::temp_dir().join(format!("canopy-state-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let files = StateFiles::open(dir.clone());
        files.set(
            "projects".into(),
            Some(r#"{"state":{"paths":["/a"]},"version":1}"#.into()),
        );
        files.flush();
        let text = std::fs::read_to_string(dir.join("projects.json")).unwrap();
        assert!(text.contains("\n"), "written indented");
        let again = StateFiles::open(dir.clone());
        let loaded: serde_json::Value =
            serde_json::from_str(&again.values.lock()["projects"]).unwrap();
        assert_eq!(loaded["state"]["paths"][0], "/a");
        files.set("projects".into(), None);
        files.flush();
        assert!(!dir.join("projects.json").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
