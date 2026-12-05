# Repository Guidelines

## Project Overview

FerroGate is a single-binary, local-first AI API gateway and control plane. A Rust (Axum) server (`crates/ferrogate`) exposes an OpenAI-compatible proxy (`/v1/chat/completions`, `/v1/models`), a session-guarded admin REST API (`/admin/api/*`), and an embedded React + TypeScript SPA (`apps/web`) served via `rust-embed` from `apps/web/dist`.

---

## Consistency

- **No deviant parallel mechanisms.** Extend the established stack instead of forking a special-case path: all SQLite access goes through SeaORM entities (`src/entities/`) and migrations (`src/migration/`) — never raw `sqlx` queries or inline `CREATE TABLE` schema. Reuse existing DTOs and helpers (e.g. `providers/types.rs`) rather than duplicating a private parallel layer. One canonical way to do each thing.
- Releases are tag-driven: pushing a `v*` tag triggers `release.yml`.

---

## Architecture & Data Flow

### Proxy Hot Path (`crates/ferrogate/src/`)
1. **Auth & Quota (`auth/middleware.rs`, `auth/mod.rs`, `auth/limiter.rs`):** `require_virtual_key` hashes `Bearer <key>` with SHA-256 and looks up `CachedKey` in `moka` (5s TTL; misses memoized). `/v1/models` skips budget and RPM/TPM enforcement; `/v1/chat/completions` checks `live_spend` (`DashMap<String, Arc<AtomicI64>>` in micro-USD) and GCRA `governor` RPM/TPM limiters before dispatch.
2. **Cache & Routing (`cache.rs`, `routing/mod.rs`):** Deterministic (`temperature == 0`, `stream == false`) requests without `Cache-Control: no-cache` or `X-FerroGate-Cache: false` check `ResponseCache` (`moka`, 60s TTL). `RoutingService::resolve_targets` queries `moka` (5s TTL) or joins `routing_rules` + active `providers`, filters open `CircuitBreakerRegistry` providers (`3` consecutive failures -> `15s` open), and orders each priority tier via weighted exponential-race shuffle.
3. **Adapter Translation & Zero-Buffer Streaming (`providers/`, `proxy/`):** `UpstreamProvider` adapters (`openai.rs`, `anthropic.rs`, `gemini.rs`) translate requests and responses to OpenAI format over a pooled HTTP/2 `reqwest::Client`. For `stream: true`, `open_stream` (`proxy/streaming.rs`) peeks only the first upstream `StreamEvent`; retryable `429`/`5xx`/transport failures fail over before sending HTTP `200`, then `ManagedStream` pipes subsequent SSE chunks directly without buffering. `StreamTelemetry::Drop` guarantees telemetry and live-spend accounting even on client disconnect.
4. **Decoupled Async Telemetry (`telemetry.rs`):** Request handlers never write to SQLite. They emit `TelemetryEvent` via `mpsc::Sender::try_send` (`10_000` capacity, dropping on backpressure rather than stalling traffic). A background task batches up to `100` events or flushes every `500ms` inside one SQLite transaction (`request_logs` insert + `virtual_keys.spent_usd` increment), then reconciles `live_spend`.
5. **SPA Asset Embedding (`assets.rs`):** `FrontendAssets` embeds `../../apps/web/dist` (`#[allow_missing = true]`). `serve_spa` serves `/assets/*` as `public, max-age=31536000, immutable`, returns JSON `404` for unknown `/v1/*`, `/admin/*`, `/health`, or missing dotted files, and falls back to `index.html` (`no-cache`) for client routes.

### Control Plane UI (`apps/web/src/`)
- Code-based `@tanstack/react-router` routes (`/`, `/login`, `/keys`, `/routing`, `/routing/$providerId`, `/guardrails`, `/webhooks`, `/logs`, `/settings`, `/prompts`, `/mcp-servers`, `/playground`, `/users`, `/pricing`, `/audit`) render inside the `AppShell` and collapsible `SideNav` (`App.tsx`), with light/dark/system theming from `useThemeMode`.
- Data fetching uses TanStack Query (`api/client.ts` + `api/queryKeys.ts`) against `/admin/api/*`; the Playground uses the same API client to stream `/v1/chat/completions`, with `AbortController` cancellation and live TTFT/tok-s calculation.
- Control-plane MCP: `POST /admin/mcp` (`admin/control_mcp.rs`) speaks MCP JSON-RPC 2.0 for agents. It authenticates with a control-plane session token (`Authorization: Bearer fgs_…` or the `fg_session` cookie), filters tools by role capability, and audits mutations. Tools cover providers, provider health, routes, usage, recent requests, key listing and scoped key minting.

---

## Key Directories

- `crates/ferrogate/src/` — Rust gateway (`admin/`, `auth/`, `entities/`, `migration/`, `providers/`, `proxy/`, plus root state/config/cache/routing/telemetry modules).
- `crates/ferrogate/tests/` — Integration test binaries (`admin_integration.rs`, `assets_integration.rs`, `auth_integration.rs`, `proxy_integration/`).
- `apps/web/src/` — React SPA (`api/`, `components/{common,guardrails,keys,logs,mcp,overview,playground,prompts,routing,settings,users,webhooks}/`, `hooks/`, `pages/`, `utils/`).
- `.github/workflows/` — `ci.yml` (push to `main` + PRs): `frontend` (lint + build, uploads `web-dist`) → `backend` (fmt/clippy/test; release build only on non-PR) → `image` (GHCR push only on non-PR). `release.yml` (push of a `v*` tag): Linux/Windows/macOS release tarballs.

---

## Development Commands

Build order matters: `apps/web/dist` is embedded by `rust-embed` at Rust compile time. Run frontend builds before Rust release builds or asset integration tests.

```bash
# Install JS workspace dependencies (root)
npm install

# Run gateway (:8080) + Vite dev server concurrently (Vite proxies /v1, /admin, /health)
make dev

# Build SPA (apps/web/dist) then optimized release binary (target/release/ferrogate)
make build

# Run Rust workspace tests, oxlint, and frontend production build
make test

# Check formatting, clippy (-D warnings), and oxlint
make lint

# Format Rust workspace
make fmt

# Build multi-stage Docker image / remove apps/*/dist and target/
make docker
make clean
```

Workspace equivalents: `npm run build` (`tsc -b && vite build`), `npm run lint` (`oxlint`), `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace --locked`.

---

## Code Conventions & Common Patterns

### Rust (`crates/ferrogate`)
- **Routing & State DI:** Axum `0.8` requires brace parameter syntax (`/{id}`, `/{model}`)—never `:id`. Handlers receive `State(state): State<AppState>` (`Arc`-backed caches, `DatabaseConnection`, `reqwest::Client`, `TelemetrySender`).
- **Errors:** Use `AppResult<T>` (`error.rs`), emitting OpenAI-shaped `{"error":{"message","type","code","param"}}`. Return `not_found` helpers for missing entities (`<resource> '<id>' not found`); keep `UpstreamCallError` distinct and map explicitly.
- **Database & Migrations:** SeaORM `2.0` over SQLite `WAL` (`db.rs` applies `WAL`, `NORMAL`, `foreign_keys=ON`, `busy_timeout=5000` on `after_connect`). Booleans in entities are `i64` (`!= 0` / `i64::from(...)`); timestamps are RFC 3339 `String`; list/JSON fields use `*_json` text columns. Name migrations `mYYYYMMDD_NNNNNN_<snake_case>.rs` using `sea_orm_migration::schema` helpers, idempotent seeds (`OnConflict::do_nothing()`), and register in `migration/mod.rs`.
- **Caches & Concurrency:** Never hold `Mutex` or run SQLite writes in proxy handlers. When admin endpoints mutate `providers`/`routing_rules`, `model_pricing`, `virtual_keys`, or `app_settings`, invalidate the corresponding cache **and** await `run_pending_tasks().await` (or update `AtomicBool`/`AuthService`) immediately.

### Frontend (`apps/web`)
- **UI & Styling (`src/index.css` + `src/components/ui/kit.tsx`):** Tailwind v4 with shadcn primitives and a small compatibility layer (`kit.tsx`) that exposes `HStack`/`VStack`/`Grid`, `Section`, `Table`, dialogs, drawers and form controls. Design tokens live in `src/index.css` (warm paper, rust accent, serif display). Use Tailwind utilities and the kit; prefer `HStack`/`VStack`/`Grid` for layout and keep raw `<div>` for minimal DOM hosts (e.g., Recharts wrappers, table scroll containers).
- **Router & Tables:** Code-based routes in `src/router.tsx` (`SideNavItem` uses `RouterLink` adapter in `App.tsx` mapping `href` -> `to`). `LogsTable.tsx` uses `@tanstack/react-table/legacy` (`useLegacyTable`, `getCoreRowModel`); other tables use the kit `Table` with `T & Record<string, unknown>`, `pixel()`, and `proportional()`. Page layouts use `SplitPage`/`RailSection` (`components/common/PageLayout.tsx`) for main-plus-rail compositions.
- **TypeScript Strictness (`tsconfig.app.json`):** `strict`, `verbatimModuleSyntax` (`import type` required), `erasableSyntaxOnly` (no TS `enum`/parameter properties), `noUnusedLocals`, `noUnusedParameters`. Use `@/*` alias for `src/*`; keep files focused and modular.

---

## Important Files

- **Workspace & Infra:** `Cargo.toml`, `crates/ferrogate/Cargo.toml`, `package.json`, `apps/web/package.json`, `Makefile`, `Dockerfile`, `compose.yaml`, `.github/workflows/ci.yml`, `.env.example`, `.editorconfig`.
- **Rust Entry & Core:** `crates/ferrogate/src/main.rs` (graceful shutdown + 10s telemetry drain), `lib.rs` (`AppState`, `build_app`, layer stack), `config.rs`, `db.rs`, `assets.rs`, `error.rs`, `routing/mod.rs`, `telemetry.rs`, `cache.rs`, `tokenizer.rs`, `admin/mod.rs`, `admin/control_mcp.rs`, `proxy/{mod,chat/finish.rs,streaming.rs}`, `providers/{mod,openai,anthropic,gemini}.rs`.
- **Frontend Entry & Core:** `apps/web/src/main.tsx`, `App.tsx`, `router.tsx`, `index.css`, `components/ui/kit.tsx`, `components/common/PageLayout.tsx`, `api/{client,types}.ts`, `apps/web/vite.config.ts`.

---

## Runtime & Tooling Preferences

- **Toolchains:** Rust `stable` + `clippy` + `rustfmt` (`rust-toolchain.toml`); Node `22` (`.nvmrc`, `engines.node >= 22`) with **npm workspaces** (not pnpm/yarn/bun). `Makefile` requires a POSIX `bash` shell.
- **Linter & Formatter:** `cargo fmt --all`, `cargo clippy --workspace --all-targets -- -D warnings`, and `oxlint` (`apps/web/.oxlintrc.json`: `react`, `typescript`, `oxc`; `react/rules-of-hooks: error`, `react/only-export-components: warn`). No Prettier or ESLint.
- **Environment & Defaults:** `HOST=0.0.0.0`, `PORT=8080`, `DATABASE_URL=sqlite://ferrogate.db?mode=rwc` (`sqlite:///data/ferrogate.db?mode=rwc` in `Dockerfile`), `RUST_LOG=ferrogate=debug,tower_http=debug,info`. **`FERROGATE_ENCRYPTION_KEY` is required at startup** (32 bytes as 64-char hex or base64; `openssl rand -hex 32`) — it seals stored provider/webhook credentials (`crypto.rs`); the binary exits without it. Seed migration creates `key-demo-local` (`sk-fg-demo-ferrogate-local-key-01`, $50 cap, 120 RPM, 200k TPM) and inactive sample providers. `/admin/api/*` requires a session cookie from `POST /admin/api/session/login`, a matching `sec-fetch-site: same-origin` proof on state-changing requests, and a capability check per path (`admin/policy.rs`). Bootstrap owner is `admin@ferrogate.local`; its password is **random (`fg-<32 hex>`), printed once to stderr on first DB creation** (not `ferrogate`), and `must_change_password` forces rotation at first sign-in.

---

## Testing & QA

- **Backend Only (No JS Test Runner):** Frontend QA relies on `npm run lint` (`oxlint`) and `npm run build` (`tsc -b && vite build`). Backend tests use `#[tokio::test]` with one `[dev-dependencies]` entry (`tower`) and zero external network calls.
- **Isolation Pattern:** Each test spins up an ephemeral SQLite file under `std::env::temp_dir()` (converting `\` to `/` for Windows SQLx compatibility) via `ferrogate::db::init_db`, neutralizes seeded rows as needed, binds `127.0.0.1:0`, and uses in-process Axum mock upstreams (`tests/proxy_integration/support/mock.rs`).
- **Async Telemetry Tests:** Because log inserts are batched asynchronously, poll DB state (e.g., `Harness::await_logs`) rather than sleeping fixed intervals.

```bash
cargo test --workspace                       # Full unit + integration suite (requires apps/web/dist built)
cargo test -p ferrogate --lib                # Unit tests (providers, tokenizer, admin helpers)
cargo test -p ferrogate --test proxy_integration
cargo test -p ferrogate --test auth_integration
cargo test -p ferrogate --test admin_integration
cargo test -p ferrogate --test assets_integration
```
