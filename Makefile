.PHONY: dev-server dev-web web build test check clean

# Development: run both (two terminals). Web on :3000 proxies /api to :7878.
dev-server:
	cargo run -p canopy

dev-web:
	pnpm --dir web dev

# Production: static UI first, then a release binary that embeds it.
web:
	pnpm --dir web install --frozen-lockfile
	pnpm --dir web build

build: web
	cargo build --release
	@echo "binary: target/release/canopy"

test:
	cargo test

check:
	cargo fmt --check
	cargo clippy --all-targets -- -D warnings
	pnpm --dir web typecheck

clean:
	cargo clean
	rm -rf web/.next web/out
