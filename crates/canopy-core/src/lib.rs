//! Canopy core: everything except HTTP.
//!
//! All methods on [`Canopy`] are synchronous and may block on disk or git;
//! the HTTP layer calls them from `spawn_blocking`.

mod error;
pub mod fs;
pub mod git;
mod gitcli;
pub mod history;
pub mod pathlist;
pub mod paths;
pub mod projects;
pub mod search;
pub mod watch;
pub mod worktree;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use parking_lot::{Mutex, RwLock};

pub use error::{Error, Result};
use projects::{Project, ProjectStore};
use watch::{Watch, WatchHub};
use worktree::Worktree;

/// Starts empty: the page registers its projects (kept in the browser) on load.
#[derive(Default)]
pub struct Canopy {
    projects: ProjectStore,
    /// Canonical worktree root -> owning project id. The allow-list for every
    /// path-taking request; refreshed from `git worktree list`.
    roots: RwLock<HashMap<PathBuf, String>>,
    /// Opened repositories, one per worktree root (gix handles are cheap to
    /// clone into thread-locals, expensive to open).
    repos: Mutex<HashMap<PathBuf, gix::ThreadSafeRepository>>,
    watches: WatchHub,
}

impl Canopy {
    // ---- projects -------------------------------------------------------

    pub fn projects(&self) -> Vec<Project> {
        self.projects.list()
    }

    pub fn add_project(&self, path: &Path) -> Result<Project> {
        let path = path
            .canonicalize()
            .map_err(|_| Error::BadRequest(format!("no such directory: {}", path.display())))?;
        let main = worktree::main_root(&path).map_err(|e| {
            Error::BadRequest(format!("not a git repository: {} ({e})", path.display()))
        })?;
        let project = self.projects.add(main)?;
        self.worktrees(&project.id)?; // registers its roots
        Ok(project)
    }

    pub fn remove_project(&self, id: &str) -> Result<()> {
        self.projects
            .remove(id)?
            .ok_or_else(|| Error::NotFound(format!("project {id}")))?;
        let gone: Vec<PathBuf> = {
            let mut roots = self.roots.write();
            let gone = roots
                .iter()
                .filter(|(_, p)| *p == id)
                .map(|(r, _)| r.clone())
                .collect();
            roots.retain(|_, p| p != id);
            gone
        };
        let mut repos = self.repos.lock();
        for r in gone {
            repos.remove(&r);
        }
        Ok(())
    }

    // ---- worktrees ------------------------------------------------------

    pub fn worktrees(&self, project_id: &str) -> Result<Vec<Worktree>> {
        let project = self
            .projects
            .get(project_id)
            .ok_or_else(|| Error::NotFound(format!("project {project_id}")))?;
        let worktrees = worktree::list(&project.path)?;
        let mut roots = self.roots.write();
        roots.retain(|_, p| p != project_id);
        for worktree in worktrees.iter().filter(|w| !w.bare && !w.prunable) {
            roots.insert(worktree.path.clone(), project_id.to_string());
        }
        Ok(worktrees)
    }

    /// Map a client-supplied worktree path to its canonical root, or refuse.
    /// Fast path is a hash lookup; on a miss the worktree lists are re-read
    /// once (an agent may have just run `git worktree add`).
    pub fn authorize(&self, worktree: &str) -> Result<PathBuf> {
        let deny = || Error::Forbidden(format!("not a registered worktree: {worktree}"));
        let path = Path::new(worktree).canonicalize().map_err(|_| deny())?;
        if self.roots.read().contains_key(&path) {
            return Ok(path);
        }
        self.refresh_roots();
        if self.roots.read().contains_key(&path) {
            Ok(path)
        } else {
            Err(deny())
        }
    }

    fn refresh_roots(&self) {
        for p in self.projects.list() {
            if let Err(e) = self.worktrees(&p.id) {
                tracing::warn!(project = %p.path.display(), "listing worktrees failed: {e}");
            }
        }
    }

    // ---- read-only views (root must come from `authorize`) --------------

    pub fn list_dir(&self, root: &Path, rel: &str) -> Result<Vec<fs::DirEntry>> {
        fs::list_dir(root, rel)
    }

    pub fn read_file(&self, root: &Path, rel: &str) -> Result<fs::FileContent> {
        fs::read_file(root, rel)
    }

    /// Every non-ignored path in the worktree, presorted for @pierre/trees.
    /// Cached while the worktree is watched; only creates/removes invalidate it.
    pub fn all_paths(&self, root: &Path) -> Result<Arc<pathlist::PathList>> {
        let Some(watch) = self.watches.get(root) else {
            return Ok(Arc::new(pathlist::list_all(root)?));
        };
        if let Ok(cached) = watch.cached_paths() {
            return Ok(cached);
        }
        let _flight = watch.paths_flight.lock(); // one walk at a time; others reuse it
        let generation = match watch.cached_paths() {
            Ok(cached) => return Ok(cached),
            Err(generation) => generation,
        };
        let fresh = Arc::new(pathlist::list_all(root)?);
        watch.store_paths(generation, fresh.clone());
        Ok(fresh)
    }

    pub fn changes(&self, root: &Path) -> Result<Arc<Vec<git::Change>>> {
        let Some(watch) = self.watches.get(root) else {
            return Ok(Arc::new(git::status(root)?)); // nobody watching: no cache
        };
        if let Ok(cached) = watch.cached_status() {
            return Ok(cached);
        }
        // git status can take ~1 s in a big repo: run it once, let concurrent
        // callers wait and take the result from the cache.
        let _flight = watch.status_flight.lock();
        let generation = match watch.cached_status() {
            Ok(cached) => return Ok(cached),
            Err(generation) => generation,
        };
        let fresh = Arc::new(git::status(root)?);
        watch.store_status(generation, fresh.clone());
        Ok(fresh)
    }

    /// `path` as it was in revision `rev` (a commit id or ref): the read-only
    /// "open file at revision". `None` when the file did not exist there.
    pub fn file_at(&self, root: &Path, rev: &str, path: &str) -> Result<Option<fs::FileContent>> {
        paths::join(root, path)?;
        let ok = !rev.is_empty()
            && !rev.starts_with('-')
            && rev.len() <= 256
            && rev
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || "._/-~^@".contains(c));
        if !ok {
            return Err(Error::BadRequest(format!("invalid revision: {rev}")));
        }
        let repo = self.repo(root)?;
        let commit = repo
            .rev_parse_single(rev)
            .map_err(|_| Error::NotFound(format!("revision {rev}")))?
            .object()
            .map_err(Error::git)?
            .peel_to_commit()
            .map_err(Error::git)?;
        let tree = commit.tree().map_err(Error::git)?;
        let Some(entry) = tree.lookup_entry_by_path(path).map_err(Error::git)? else {
            return Ok(None);
        };
        if !entry.mode().is_blob() {
            return Ok(None);
        }
        let obj = entry.object().map_err(Error::git)?;
        Ok(Some(fs::classify(obj.detach().data)))
    }

    /// A blob by object id (for expanding context in commit diffs).
    pub fn blob(&self, root: &Path, oid: &str) -> Result<fs::FileContent> {
        let id = gix::ObjectId::from_hex(oid.as_bytes())
            .map_err(|_| Error::BadRequest(format!("invalid object id: {oid}")))?;
        let repo = self.repo(root)?;
        let obj = repo.find_object(id).map_err(Error::git)?;
        if obj.kind != gix::object::Kind::Blob {
            return Err(Error::BadRequest(format!("not a blob: {oid}")));
        }
        Ok(fs::classify(obj.detach().data))
    }

    /// Content search; `cancel` is polled so an abandoned request stops early.
    pub fn search(
        &self,
        root: &Path,
        query: &search::SearchQuery,
        cancel: &std::sync::atomic::AtomicBool,
    ) -> Result<search::SearchResult> {
        search::search(root, query, cancel)
    }

    pub fn diff(&self, root: &Path, rel: &str, old_rel: Option<&str>) -> Result<git::FileDiff> {
        let repo = self.repo(root)?;
        git::diff(&repo, root, rel, old_rel)
    }

    /// Start (or join) the fs watch for a root. Keep the `Arc` alive for as
    /// long as you want events.
    pub fn watch(&self, root: &Path) -> Result<Arc<Watch>> {
        if let Some(w) = self.watches.get(root) {
            return Ok(w);
        }
        let git_dir = PathBuf::from(gitcli::run_string(
            root,
            &["rev-parse", "--absolute-git-dir"],
        )?);
        let git_dir = git_dir.canonicalize().unwrap_or(git_dir);
        self.watches.acquire(root, &git_dir)
    }

    fn repo(&self, root: &Path) -> Result<gix::Repository> {
        let mut repos = self.repos.lock();
        if let Some(r) = repos.get(root) {
            return Ok(r.to_thread_local());
        }
        let ts = gix::ThreadSafeRepository::open(root).map_err(Error::git)?;
        let local = ts.to_thread_local();
        repos.insert(root.to_path_buf(), ts);
        Ok(local)
    }
}
