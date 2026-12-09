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
    // Hashed build assets never fall back: a miss is a real 404.
    if path.starts_with("_next/") {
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
