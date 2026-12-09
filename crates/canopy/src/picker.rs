//! Native "choose folder" dialog, shown by the server process.
//!
//! The browser cannot hand us an absolute path (File System Access API only
//! gives handles), but the server runs on the user's machine, so it can open
//! the OS dialog itself. Only offered on loopback binds: on a remote bind the
//! dialog would pop up on the wrong screen.

use std::process::Command;

pub enum Picked {
    Path(String),
    Cancelled,
    Unsupported(String),
}

pub fn pick_folder(prompt: &str) -> Picked {
    if cfg!(target_os = "macos") {
        // The dialog must come to the front, over the browser. AppleScript's
        // own `activate` turns osascript into a foreground app and takes ~2s;
        // asking AppKit directly takes ~0.3s and needs no Automation permission
        // (telling another app, such as SystemUIServer, would).
        let script = format!(
            "use framework \"AppKit\"\nuse scripting additions\n\
             current application's NSApplication's sharedApplication()'s activateIgnoringOtherApps:true\n\
             POSIX path of (choose folder with prompt \"{}\")",
            prompt.replace('"', "'")
        );
        return run(
            Command::new("osascript").args(["-e", &script]),
            |code, err| {
                // -128 = user cancelled
                code == Some(1) && err.contains("-128")
            },
        );
    }
    if cfg!(target_os = "linux") {
        if which("zenity") {
            return run(
                Command::new("zenity").args(["--file-selection", "--directory", "--title", prompt]),
                |code, _| code == Some(1),
            );
        }
        if which("kdialog") {
            return run(
                Command::new("kdialog").args(["--getexistingdirectory", ".", "--title", prompt]),
                |code, _| code == Some(1),
            );
        }
        return Picked::Unsupported("no zenity or kdialog installed".into());
    }
    Picked::Unsupported(format!(
        "no native folder dialog on {}",
        std::env::consts::OS
    ))
}

fn run(cmd: &mut Command, is_cancel: impl Fn(Option<i32>, &str) -> bool) -> Picked {
    match cmd.output() {
        Ok(out) if out.status.success() => {
            let path = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if path.is_empty() {
                Picked::Cancelled
            } else {
                Picked::Path(path)
            }
        }
        Ok(out) => {
            let err = String::from_utf8_lossy(&out.stderr);
            if is_cancel(out.status.code(), &err) {
                Picked::Cancelled
            } else {
                Picked::Unsupported(err.trim().to_string())
            }
        }
        Err(e) => Picked::Unsupported(e.to_string()),
    }
}

fn which(bin: &str) -> bool {
    std::env::var_os("PATH")
        .is_some_and(|p| std::env::split_paths(&p).any(|d| d.join(bin).is_file()))
}

/// Show `path` selected in the OS file manager.
pub fn reveal(path: &std::path::Path) -> std::io::Result<()> {
    let status = if cfg!(target_os = "macos") {
        Command::new("open").arg("-R").arg(path).status()?
    } else {
        // no portable "select" on Linux: open the containing folder
        let dir = if path.is_dir() {
            path
        } else {
            path.parent().unwrap_or(path)
        };
        Command::new("xdg-open").arg(dir).status()?
    };
    if status.success() {
        Ok(())
    } else {
        Err(std::io::Error::other(format!(
            "file manager exited with {status}"
        )))
    }
}
