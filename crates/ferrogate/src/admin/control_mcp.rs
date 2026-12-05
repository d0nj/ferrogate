//! MCP server for the control plane, so AI agents can drive the gateway
//! itself: mint virtual keys, read usage and inspect routing.
//!
//! The endpoint speaks JSON-RPC 2.0 over `POST /admin/mcp`. Authentication is
//! a control-plane session token, either `Authorization: Bearer fgs_…` (the
//! token returned by `/admin/api/session/login`) or the `fg_session` cookie.
//! Every tool is additionally gated on the caller's role capabilities, and
//! mutations are written to the audit log like their REST counterparts.

use axum::{
    body::Bytes,
    extract::State,
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::post,
    Json, Router,
};
use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
use serde_json::{json, Value};

use crate::{
    auth::role::Capability,
    auth::session::Principal,
    entities::{provider, request_log, virtual_key},
    mcp::jsonrpc::{
        self, Envelope, Reply, RpcError, INTERNAL_ERROR, INVALID_PARAMS, METHOD_NOT_FOUND,
    },
    AppState,
};

use super::{audit, keys, overview::stats, routes};

pub const DEFAULT_PROTOCOL_VERSION: &str = "2025-06-18";

const SERVER_NAME: &str = "ferrogate-control";

const TOOL_FORBIDDEN: i64 = -32001;

const MAX_RECENT_REQUESTS: u64 = 100;

const INSTRUCTIONS: &str = "Control plane for the FerroGate AI gateway. Use these tools to inspect providers, routes, usage and request logs, and to mint scoped virtual keys for calling the OpenAI-compatible proxy at /v1/chat/completions.";

struct ToolSpec {
    name: &'static str,
    description: &'static str,
    capability: Capability,
    schema: Value,
}

fn tools() -> Vec<ToolSpec> {
    vec![
        ToolSpec {
            name: "list_providers",
            description: "List configured upstream providers with type, dialect, base URL, model catalogue and timeout.",
            capability: Capability::ManageProviders,
            schema: json!({
                "type": "object",
                "properties": {},
                "additionalProperties": false
            }),
        },
        ToolSpec {
            name: "get_provider_health",
            description: "Circuit state, request counts and tail latency (p50/p90/p95/p99) per provider for a time window.",
            capability: Capability::ReadOverview,
            schema: window_schema(),
        },
        ToolSpec {
            name: "list_routes",
            description: "List routing aliases with their weighted targets, per-alias strategy and fallback chains.",
            capability: Capability::ManageRouting,
            schema: json!({
                "type": "object",
                "properties": {},
                "additionalProperties": false
            }),
        },
        ToolSpec {
            name: "list_virtual_keys",
            description: "List virtual keys with budget, spend, rate limits, allowed models and status.",
            capability: Capability::ManageKeys,
            schema: json!({
                "type": "object",
                "properties": {},
                "additionalProperties": false
            }),
        },
        ToolSpec {
            name: "create_virtual_key",
            description: "Mint a new virtual key for the OpenAI-compatible proxy. The plaintext key is returned once; store it immediately.",
            capability: Capability::ManageKeys,
            schema: json!({
                "type": "object",
                "properties": {
                    "name": { "type": "string", "description": "Display name for the key" },
                    "budget_usd": { "type": "number", "description": "Lifetime spend cap in USD" },
                    "rpm_limit": { "type": "integer", "description": "Requests per minute cap" },
                    "tpm_limit": { "type": "integer", "description": "Tokens per minute cap" },
                    "allowed_models": { "type": "array", "items": { "type": "string" }, "description": "Model allowlist; empty means all models" },
                    "tags": { "type": "array", "items": { "type": "string" } },
                    "team_name": { "type": "string" },
                    "expires_at": { "type": "string", "description": "RFC 3339 expiry timestamp" }
                },
                "required": ["name"],
                "additionalProperties": false
            }),
        },
        ToolSpec {
            name: "get_usage_summary",
            description: "Traffic KPIs for a time window: requests, RPM, spend, error/fallback/cache rates, TTFT and latency percentiles.",
            capability: Capability::ReadOverview,
            schema: window_schema(),
        },
        ToolSpec {
            name: "list_recent_requests",
            description: "Recent proxied requests, newest first, with routing metadata, status, tokens, cost and latency. Prompt and response text are never returned.",
            capability: Capability::ReadLogs,
            schema: json!({
                "type": "object",
                "properties": {
                    "limit": { "type": "integer", "minimum": 1, "maximum": MAX_RECENT_REQUESTS, "description": "Rows to return (default 20)" },
                    "status": { "type": "integer", "description": "Filter by exact status code" },
                    "model": { "type": "string", "description": "Filter by model substring" }
                },
                "additionalProperties": false
            }),
        },
    ]
}

fn window_schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "window": {
                "type": "string",
                "enum": ["1h", "24h", "7d"],
                "description": "Aggregation window (default 24h)"
            }
        },
        "additionalProperties": false
    })
}

pub fn router() -> Router<AppState> {
    Router::new().route("/admin/mcp", post(handle))
}

fn session_token(headers: &HeaderMap) -> Option<String> {
    if let Some(value) = headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
    {
        if let Some(token) = value.strip_prefix("Bearer ") {
            let trimmed = token.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }

    let cookies = headers
        .get(header::COOKIE)
        .and_then(|value| value.to_str().ok())?;
    cookies.split(';').find_map(|pair| {
        let (name, value) = pair.trim().split_once('=')?;
        (name == "fg_session").then(|| value.to_string())
    })
}

async fn principal(state: &AppState, headers: &HeaderMap) -> Option<Principal> {
    let token = session_token(headers)?;
    let session = state.sessions().get(&token).await?;
    Some(Principal {
        user_id: session.user_id,
        email: session.email,
        role: session.role,
        must_change_password: false,
    })
}

async fn handle(State(state): State<AppState>, headers: HeaderMap, body: Bytes) -> Response {
    let Some(principal) = principal(&state, &headers).await else {
        return unauthorized();
    };

    let envelope = match jsonrpc::parse_body(&body) {
        Ok(envelope) => envelope,
        Err(reply) => return Json(reply.into_value()).into_response(),
    };

    let mut replies = Vec::new();
    match envelope {
        Envelope::Single(request) => {
            if let Some(reply) = dispatch(&state, &principal, request).await {
                replies.push(reply);
            }
        }
        Envelope::Batch(requests) => {
            for request in requests {
                if let Some(reply) = dispatch(&state, &principal, request).await {
                    replies.push(reply);
                }
            }
        }
    }

    if replies.is_empty() {
        return StatusCode::ACCEPTED.into_response();
    }

    let is_batch = body
        .iter()
        .find(|byte| !byte.is_ascii_whitespace())
        .is_some_and(|byte| *byte == b'[');
    if is_batch {
        let payload: Vec<Value> = replies.into_iter().map(Reply::into_value).collect();
        Json(Value::Array(payload)).into_response()
    } else {
        let payload = replies
            .into_iter()
            .next()
            .map(Reply::into_value)
            .unwrap_or(Value::Null);
        Json(payload).into_response()
    }
}

fn unauthorized() -> Response {
    let body = json!({
        "jsonrpc": "2.0",
        "id": Value::Null,
        "error": {
            "code": TOOL_FORBIDDEN,
            "message": "authenticate with 'Authorization: Bearer <session token> from /admin/api/session/login>'"
        }
    });
    (
        StatusCode::UNAUTHORIZED,
        [(header::WWW_AUTHENTICATE, "Bearer")],
        Json(body),
    )
        .into_response()
}

async fn dispatch(
    state: &AppState,
    principal: &Principal,
    request: jsonrpc::Request,
) -> Option<Reply> {
    let id = request.id.clone();
    let outcome = match request.method.as_str() {
        "initialize" => Ok(initialize_result(&request.params)),
        "ping" => Ok(json!({})),
        "notifications/initialized" | "notifications/cancelled" => return None,
        "tools/list" => tools_list(principal),
        "tools/call" => tools_call(state, principal, request.params).await,
        other => Err(RpcError::new(
            METHOD_NOT_FOUND,
            format!("unknown method '{other}'"),
        )),
    };

    id.map(|id| Reply { id, outcome })
}

fn initialize_result(params: &Value) -> Value {
    let requested = params
        .get("protocolVersion")
        .and_then(Value::as_str)
        .unwrap_or(DEFAULT_PROTOCOL_VERSION);
    json!({
        "protocolVersion": requested,
        "capabilities": { "tools": { "listChanged": false } },
        "serverInfo": { "name": SERVER_NAME, "version": env!("CARGO_PKG_VERSION") },
        "instructions": INSTRUCTIONS
    })
}

fn tools_list(principal: &Principal) -> Result<Value, RpcError> {
    let visible: Vec<Value> = tools()
        .iter()
        .filter(|tool| principal.can(tool.capability))
        .map(|tool| {
            json!({
                "name": tool.name,
                "description": tool.description,
                "inputSchema": tool.schema,
            })
        })
        .collect();
    Ok(json!({ "tools": visible }))
}

fn tool_result(value: Value) -> Value {
    json!({
        "content": [{ "type": "text", "text": value.to_string() }],
        "structuredContent": value,
        "isError": false
    })
}

fn tool_error(message: impl Into<String>) -> Value {
    json!({
        "content": [{ "type": "text", "text": message.into() }],
        "isError": true
    })
}

async fn tools_call(
    state: &AppState,
    principal: &Principal,
    params: Value,
) -> Result<Value, RpcError> {
    let name = params
        .get("name")
        .and_then(Value::as_str)
        .ok_or_else(|| RpcError::new(INVALID_PARAMS, "missing tool name"))?;
    let arguments = params.get("arguments").cloned().unwrap_or(json!({}));
    if !arguments.is_object() {
        return Err(RpcError::new(INVALID_PARAMS, "arguments must be an object"));
    }

    let catalog = tools();
    let tool = catalog
        .iter()
        .find(|tool| tool.name == name)
        .ok_or_else(|| RpcError::new(METHOD_NOT_FOUND, format!("unknown tool '{name}'")))?;

    if !principal.can(tool.capability) {
        audit::record(
            &state.db,
            audit::Actor::Principal(principal),
            &format!("mcp {name}"),
            None,
            audit::OUTCOME_DENY,
            Some("missing capability"),
        )
        .await
        .ok();
        return Err(RpcError::new(
            TOOL_FORBIDDEN,
            format!("'{name}' requires the {:?} capability", tool.capability),
        ));
    }

    let outcome = match name {
        "list_providers" => list_providers(state).await,
        "get_provider_health" => provider_health(state, &arguments).await,
        "list_routes" => list_routes(state).await,
        "list_virtual_keys" => list_virtual_keys(state).await,
        "create_virtual_key" => create_virtual_key(state, principal, &arguments).await,
        "get_usage_summary" => usage_summary(state, &arguments).await,
        "list_recent_requests" => list_recent_requests(state, &arguments).await,
        _ => Err(RpcError::new(
            METHOD_NOT_FOUND,
            format!("unknown tool '{name}'"),
        )),
    };

    match outcome {
        Ok(value) => Ok(tool_result(value)),
        Err(error) => Ok(tool_error(error.message)),
    }
}

fn parse_window(arguments: &Value) -> stats::Window {
    match arguments.get("window").and_then(Value::as_str) {
        Some("1h") => stats::Window::Hour,
        Some("7d") => stats::Window::Week,
        _ => stats::Window::Day,
    }
}

fn app_rpc_error(error: crate::error::AppError) -> RpcError {
    match error {
        crate::error::AppError::BadRequest(message)
        | crate::error::AppError::NotFound(message)
        | crate::error::AppError::Conflict(message) => RpcError::new(INVALID_PARAMS, message),
        other => RpcError::new(INTERNAL_ERROR, other.to_string()),
    }
}

fn db_rpc_error(error: sea_orm::DbErr) -> RpcError {
    app_rpc_error(error.into())
}

async fn list_providers(state: &AppState) -> Result<Value, RpcError> {
    let rows = provider::Entity::find()
        .order_by_asc(provider::Column::Name)
        .all(&state.db)
        .await
        .map_err(db_rpc_error)?;

    let providers: Vec<Value> = rows
        .iter()
        .map(|row| {
            json!({
                "id": row.id,
                "name": row.name,
                "provider_type": row.provider_type,
                "api_dialect": row.api_dialect,
                "base_url": row.base_url,
                "is_active": row.is_active != 0,
                "timeout_ms": row.timeout_ms,
                "models_count": row.models_json.split(',').filter(|m| !m.is_empty()).count(),
            })
        })
        .collect();
    Ok(json!({ "providers": providers }))
}

async fn provider_health(state: &AppState, arguments: &Value) -> Result<Value, RpcError> {
    let window = parse_window(arguments);
    let aggregates = stats::fetch_aggregates(state, window)
        .await
        .map_err(app_rpc_error)?;
    let providers = provider::Entity::find()
        .order_by_asc(provider::Column::Name)
        .all(&state.db)
        .await
        .map_err(db_rpc_error)?;
    Ok(stats::provider_health(state, &providers, &aggregates))
}

async fn list_routes(state: &AppState) -> Result<Value, RpcError> {
    let targets = routes::load_targets(state).await.map_err(app_rpc_error)?;
    let fallbacks = routes::load_fallbacks(state).await.map_err(app_rpc_error)?;
    let strategies = routes::load_strategies(state)
        .await
        .map_err(app_rpc_error)?;

    let mut aliases: Vec<String> = targets.keys().cloned().collect();
    aliases.extend(fallbacks.keys().cloned());
    aliases.sort();
    aliases.dedup();

    let routes: Vec<Value> = aliases
        .into_iter()
        .map(|alias| {
            let alias_targets = targets.get(&alias).cloned().unwrap_or_default();
            let dto = routes::build_dto(alias, alias_targets, &fallbacks, &strategies);
            json!({
                "alias": dto.alias,
                "strategy": dto.strategy,
                "fallbacks": dto.fallbacks,
                "targets": dto.targets
            })
        })
        .collect();
    Ok(json!({ "routes": routes }))
}

async fn list_virtual_keys(state: &AppState) -> Result<Value, RpcError> {
    let rows = virtual_key::Entity::find()
        .order_by_desc(virtual_key::Column::CreatedAt)
        .all(&state.db)
        .await
        .map_err(db_rpc_error)?;

    let keys: Vec<Value> = rows
        .iter()
        .map(|row| {
            json!({
                "id": row.id,
                "name": row.name,
                "key_prefix": row.key_prefix,
                "team_name": row.team_name,
                "is_active": row.is_active != 0,
                "budget_usd": row.budget_usd,
                "spent_usd": row.spent_usd,
                "rpm_limit": row.rpm_limit,
                "tpm_limit": row.tpm_limit,
                "expires_at": row.expires_at,
                "allowed_models": row.allowed_models_json.split(',').filter(|m| !m.is_empty()).collect::<Vec<_>>(),
            })
        })
        .collect();
    Ok(json!({ "keys": keys }))
}

fn string_list(arguments: &Value, field: &str) -> Vec<String> {
    arguments
        .get(field)
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(Value::as_str)
                .map(str::trim)
                .filter(|item| !item.is_empty())
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default()
}

async fn create_virtual_key(
    state: &AppState,
    principal: &Principal,
    arguments: &Value,
) -> Result<Value, RpcError> {
    let name = arguments
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|name| !name.is_empty())
        .ok_or_else(|| RpcError::new(INVALID_PARAMS, "name must be a non-empty string"))?;

    let spec = keys::NewKeySpec {
        name: name.to_string(),
        budget_usd: arguments.get("budget_usd").and_then(Value::as_f64),
        rpm_limit: arguments.get("rpm_limit").and_then(Value::as_i64),
        tpm_limit: arguments.get("tpm_limit").and_then(Value::as_i64),
        allowed_models: string_list(arguments, "allowed_models"),
        allowed_mcp: string_list(arguments, "allowed_mcp"),
        tags: string_list(arguments, "tags"),
        team_name: arguments
            .get("team_name")
            .and_then(Value::as_str)
            .map(str::to_string),
        expires_at: arguments
            .get("expires_at")
            .and_then(Value::as_str)
            .map(str::to_string),
    };

    let (row, raw_key) = keys::issue_key(state, spec).await.map_err(app_rpc_error)?;

    audit::record(
        &state.db,
        audit::Actor::Principal(principal),
        "mcp create_virtual_key",
        Some(&row.id),
        audit::OUTCOME_ALLOW,
        Some(&row.name),
    )
    .await
    .ok();

    Ok(json!({
        "id": row.id,
        "name": row.name,
        "key_prefix": row.key_prefix,
        "budget_usd": row.budget_usd,
        "rpm_limit": row.rpm_limit,
        "tpm_limit": row.tpm_limit,
        "plaintext_key": raw_key
    }))
}

async fn usage_summary(state: &AppState, arguments: &Value) -> Result<Value, RpcError> {
    let window = parse_window(arguments);
    let aggregates = stats::fetch_aggregates(state, window)
        .await
        .map_err(app_rpc_error)?;
    Ok(json!({
        "window": window.label(),
        "kpis": stats::compute_kpis(&aggregates, window)
    }))
}

async fn list_recent_requests(state: &AppState, arguments: &Value) -> Result<Value, RpcError> {
    let limit = arguments
        .get("limit")
        .and_then(Value::as_u64)
        .unwrap_or(20)
        .clamp(1, MAX_RECENT_REQUESTS);

    let mut query = request_log::Entity::find()
        .order_by_desc(request_log::Column::CreatedAt)
        .limit(limit);

    if let Some(status) = arguments.get("status").and_then(Value::as_i64) {
        query = query.filter(request_log::Column::StatusCode.eq(status));
    }
    if let Some(model) = arguments
        .get("model")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|model| !model.is_empty())
    {
        query = query.filter(request_log::Column::RequestedModel.contains(model));
    }

    let rows = query.all(&state.db).await.map_err(db_rpc_error)?;

    let requests: Vec<Value> = rows
        .iter()
        .map(|row| {
            json!({
                "id": row.id,
                "created_at": row.created_at,
                "virtual_key_name": row.virtual_key_name,
                "requested_model": row.requested_model,
                "routed_provider_name": row.routed_provider_name,
                "routed_model": row.routed_model,
                "status_code": row.status_code,
                "is_streaming": row.is_streaming != 0,
                "input_tokens": row.input_tokens,
                "output_tokens": row.output_tokens,
                "cost_usd": row.cost_usd,
                "ttft_ms": row.ttft_ms,
                "latency_ms": row.latency_ms,
                "fallback_count": row.fallback_count,
                "cache_hit": row.cache_hit != 0,
                "error_message": row.error_message,
            })
        })
        .collect();
    Ok(json!({ "requests": requests }))
}
