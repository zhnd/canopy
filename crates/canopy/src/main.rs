mod api;
mod error;
mod picker;
mod server;

use std::net::SocketAddr;
use std::sync::Arc;

use anyhow::Context;
use canopy_core::Canopy;
use clap::Parser;
use tracing_subscriber::EnvFilter;

/// Read-only web viewer for git worktrees and agent changes.
#[derive(Parser)]
#[command(version)]
struct Args {
    /// Address to listen on.
    #[arg(long, env = "CANOPY_BIND", default_value = "127.0.0.1:7878")]
    bind: SocketAddr,
    /// Require this token on /api. Generated automatically for non-loopback binds.
    #[arg(long, env = "CANOPY_TOKEN")]
    token: Option<String>,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "canopy=info,canopy_core=info".into()),
        )
        .init();
    let args = Args::parse();

    // nothing is read from or written to disk: the page keeps all state
    let core = Arc::new(Canopy::default());

    // `pnpm dev` runs us under watchexec, which holds the port across restarts
    // and passes it in (listenfd): requests made while we rebuild wait instead of failing
    let listener = match listenfd::ListenFd::from_env().take_tcp_listener(0)? {
        Some(std) => {
            std.set_nonblocking(true)?;
            tokio::net::TcpListener::from_std(std)?
        }
        None => tokio::net::TcpListener::bind(args.bind)
            .await
            .with_context(|| format!("binding {}", args.bind))?,
    };
    let addr = listener.local_addr()?;

    let token = match args.token {
        Some(t) => Some(t),
        None if !addr.ip().is_loopback() => Some(server::security::random_token()),
        None => None,
    };

    let mut url = format!("http://{addr}");
    if let Some(t) = &token {
        url.push_str(&format!("/?token={t}"));
    }
    tracing::info!("canopy listening on {url}");

    server::serve(listener, server::app(core, token)).await?;
    Ok(())
}
