//! Request guard.
//!
//! - No token (default, loopback bind): only accept loopback `Host` headers,
//!   which blocks DNS-rebinding pages from reading your code.
//! - Token set (required for non-loopback binds): `/api/*` needs
//!   `Authorization: Bearer <token>` or `?token=<token>` (EventSource can't set headers).

use std::sync::Arc;

use axum::extract::{Request, State};
use axum::http::{StatusCode, header};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};

#[derive(Clone)]
pub struct Guard {
    pub token: Option<Arc<str>>,
}

pub async fn guard(State(g): State<Guard>, req: Request, next: Next) -> Response {
    match &g.token {
        None => {
            if !host_is_loopback(&req) {
                return (StatusCode::FORBIDDEN, "canopy: non-loopback Host rejected")
                    .into_response();
            }
        }
        Some(token) => {
            if req.uri().path().starts_with("/api/") && !has_token(&req, token) {
                return (StatusCode::UNAUTHORIZED, "canopy: token required").into_response();
            }
        }
    }
    next.run(req).await
}

fn host_is_loopback(req: &Request) -> bool {
    let Some(host) = req
        .headers()
        .get(header::HOST)
        .and_then(|h| h.to_str().ok())
    else {
        return false;
    };
    let name = match host.strip_prefix('[') {
        Some(v6) => v6.split(']').next().unwrap_or(""),
        None => host.rsplit_once(':').map_or(host, |(h, _)| h),
    };
    matches!(name, "localhost" | "127.0.0.1" | "::1") || name.ends_with(".localhost")
}

fn has_token(req: &Request, token: &str) -> bool {
    let bearer = req
        .headers()
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "));
    if bearer.is_some_and(|b| constant_eq(b, token)) {
        return true;
    }
    req.uri()
        .query()
        .into_iter()
        .flat_map(|q| q.split('&'))
        .filter_map(|kv| kv.strip_prefix("token="))
        .any(|v| constant_eq(v, token))
}

fn constant_eq(a: &str, b: &str) -> bool {
    a.len() == b.len()
        && a.bytes()
            .zip(b.bytes())
            .fold(0u8, |acc, (x, y)| acc | (x ^ y))
            == 0
}

pub fn random_token() -> String {
    let mut buf = [0u8; 18];
    getrandom::fill(&mut buf).expect("os rng");
    buf.iter().map(|b| format!("{b:02x}")).collect()
}
