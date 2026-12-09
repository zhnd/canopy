//! The Next.js static export (`web/out`), embedded in the binary.
//!
//! Release builds embed the files; debug builds read them from disk, so a
//! `pnpm build` is picked up without recompiling Rust.

use axum::body::Body;
use axum::http::{HeaderMap, HeaderValue, StatusCode, Uri, header};
use axum::response::{Html, IntoResponse, Response};
use rust_embed::RustEmbed;

#[derive(RustEmbed)]
#[folder = "../../web/out/"]
#[allow_missing = true]
struct Assets;

pub async fn serve(uri: Uri, headers: HeaderMap) -> Response {
    let path = uri.path().trim_start_matches('/');
    let candidates: Vec<String> = if path.is_empty() {
        vec!["index.html".into()]
    } else {
        vec![
            path.into(),
            format!("{path}.html"),
            format!("{path}/index.html"),
        ]
    };
    for name in &candidates {
        if let Some(file) = Assets::get(name) {
            return respond(name, file, &headers);
        }
    }
    // Hashed build assets and file-like paths (favicon.ico, icons/*, missing
    // route .txt payloads) never fall back to the HTML shell.
    if should_not_fallback(path) {
        return StatusCode::NOT_FOUND.into_response();
    }
    // Client-side routes fall back to the shell.
    match Assets::get("index.html") {
        Some(file) => respond("index.html", file, &headers),
        None => Html(
            "<h1>Canopy</h1><p>Web UI not built. Run <code>pnpm build</code> \
             (or open the <code>pnpm dev</code> UI at http://127.0.0.1:3300 during development).</p>",
        )
        .into_response(),
    }
}

/// Any path whose last segment has a dot counts as a file. This holds because
/// routes keep the project and worktree in the query string: a route that put
/// a file path in the URL path (say `/files/src/main.rs`) would get a 404 on
/// reload, and this rule would have to change.
fn should_not_fallback(path: &str) -> bool {
    let last = path.rsplit('/').next().unwrap_or("");
    path.starts_with("_next/") || path.starts_with("icons/") || last.contains('.')
}

fn respond(name: &str, file: rust_embed::EmbeddedFile, req: &HeaderMap) -> Response {
    let etag = format!("\"{}\"", hex(&file.metadata.sha256_hash()[..16]));
    if req
        .get(header::IF_NONE_MATCH)
        .is_some_and(|v| v.as_bytes() == etag.as_bytes())
    {
        return StatusCode::NOT_MODIFIED.into_response();
    }
    let mime = mime_guess::from_path(name).first_or_octet_stream();
    // Next puts content-hashed files under _next/static: cache forever.
    let cache = if name.starts_with("_next/static/") {
        "public, max-age=31536000, immutable"
    } else {
        "no-cache"
    };
    let mut res = Response::new(Body::from(file.data));
    let h = res.headers_mut();
    h.insert(
        header::CONTENT_TYPE,
        HeaderValue::from_str(mime.as_ref()).expect("mime is ascii"),
    );
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static(cache));
    h.insert(
        header::ETAG,
        HeaderValue::from_str(&etag).expect("etag is ascii"),
    );
    res
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_static_assets_do_not_fallback() {
        assert!(should_not_fallback("_next/static/chunks/missing.js"));
        assert!(should_not_fallback("favicon.ico"));
        assert!(should_not_fallback("icons/missing.png"));
        assert!(should_not_fallback("icons/missing"));
        assert!(should_not_fallback("manifest.webmanifest"));
        assert!(should_not_fallback("git.txt"));

        assert!(!should_not_fallback(""));
        assert!(!should_not_fallback("git"));
        assert!(!should_not_fallback("changes"));
        assert!(!should_not_fallback("search"));
    }

    #[tokio::test]
    async fn missing_file_returns_404() {
        // a name the UI will never ship: debug builds serve web/out from disk, whatever it holds
        let res = serve(
            Uri::from_static("/no-such-asset-7f3a.ico"),
            HeaderMap::new(),
        )
        .await;
        assert_eq!(res.status(), StatusCode::NOT_FOUND);
    }
}
