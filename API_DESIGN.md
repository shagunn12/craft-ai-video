# craft AI video — API design

**Version:** Internal V1 · design revision 1 · 8 December 2026  
**Status:** Partially implemented; current subset below
**Related:** [Product requirements](PRD.md) · [System architecture](SYSTEM_DESIGN_ARCHITECTURE.md) · [Database design](DATABASE_DESIGN.md)

## Implemented subset — 12 December 2026

- Better Auth `/api/auth/*` supports private email/password sign-in and sign-out; public signup is disabled. Provisioning uses a local CLI and enabled allowlist.
- `POST /api/projects` accepts only `{topic, voicePresetId}` with `male` or `female`. Trimmed topics must contain 1–4000 Unicode characters; unknown fields are rejected. Requires same-origin session access and a printable 16–128-character `Idempotency-Key`. Project, initial draft and receipt commit atomically; replay returns the same 201 payload and `meta.replayed=true`; conflicting payload returns 409.
- `GET /api/projects` returns owner-scoped `{items:[{id,title,createdAt,stage}],nextCursor}`; signed owner-bound cursor, default limit 20, maximum 50.
- `GET /api/projects/:id` returns `{id,title,topic,draft:{id,version,voicePresetId,storyboard,approvalReady}}`; absent/other-owner IDs return 404.
- Application responses use the documented envelope and no-store. All other endpoints below remain proposed, including preferences, saved ideas, planning and generation. Initial drafts have no storyboard and cannot be approved.

## 1. Purpose and scope

This API supports a private creator workspace: ideas → editable storyboard → explicit approval → asynchronous video generation → preview/download → optional Instagram delivery. The web app and workers share domain services; workers do not call these public HTTP endpoints to advance jobs.

V1 produces one MP4 with one selected voice per approved revision. Male and female are two available presets, not two automatically generated outputs. Users who want both approve separate versions with different selected voices. Production output remains English, 60–90 seconds, 1080 × 1920, 30 fps, burned-in captions, no music.

The API keeps the `/api` route prefix from the architecture. The internal contract version is `1`; schema versions are explicit in content. Introduce a versioned route prefix before a breaking public API release. Do not expose provider keys, model selection, arbitrary renderer code, R2 object keys, or raw worker controls.

## 2. Transport and shared conventions

| Concern | Contract |
| --- | --- |
| Transport | Same-origin HTTPS; UTF-8 JSON for application endpoints |
| Authentication | Better Auth session cookie; no application bearer-token API in V1 |
| Authorization | Active allowlist membership and resource ownership on every call |
| Identifiers | Server-generated opaque strings; clients must not parse them. IDs below are abbreviated examples |
| Timestamps | RFC 3339 UTC strings, e.g. `2026-12-08T11:00:00.000Z`; local schedule input is explicitly separate |
| Durations | Integer milliseconds unless field name says `Us` or `Frame`; frame ends are exclusive |
| Version fields | Positive integer optimistic-concurrency versions, returned on reads |
| Hashes | Server-produced lowercase SHA-256 hex; illustrative hashes in examples are abbreviated |
| Missing/null | Omit optional inputs; explicit `null` clears only documented nullable fields |
| Unknown fields | Reject with `422`; never mass-assign a request body to a database document |
| Caching | Private application responses and signed URLs use `Cache-Control: no-store` |
| Correlation | Server-generated `X-Request-ID` response header and `meta.requestId`; distinct from idempotency key |
| Async work | Return `202` with durable resource/job ID and `Location`; HTTP disconnect does not cancel work |
| Mutation safety | Enforce same-origin/CSRF controls in addition to cookie authentication |

Success envelope:

```json
{
  "data": {"projectId": "prj_example", "draftVersion": 1},
  "meta": {"requestId": "req_example", "replayed": false}
}
```

Lists use `data.items` and `data.nextCursor` (`null` at end). Better Auth routes and OAuth redirects retain their framework/provider response formats; they do not use this envelope.

Error envelope:

```json
{
  "error": {
    "code": "DRAFT_VERSION_CONFLICT",
    "message": "A newer draft has been saved. Reload it before approving.",
    "retryable": false,
    "details": {"currentVersion": 8}
  },
  "meta": {"requestId": "req_example"}
}
```

Return `404` for absent and other-owner resources alike. Invalid/expired session is `401`; authenticated but no longer allowlisted is `403`. Do not expose provider response bodies or internal stack traces in errors.

### Pagination

List routes accept `limit` (default 20, maximum 50), `cursor`, and only their documented filters. Use descending `(createdAt, id)` for a stable order; active statuses remain live. Cursors are opaque, integrity-protected encodings of the last tuple and filter hash. Apply owner scope independently of the cursor. Changed filters require a fresh cursor. No offset pagination or unbounded revision/delivery arrays in project responses.

### Initial request limits

These are proposed validation defaults, not measured capacity claims: JSON body ≤256 KiB; topic ≤4,000 Unicode code points; title ≤120; storyboard 1–20 scenes; total narration ≤4,000 code points; ≤20 cues and ≤10 asset references per scene. Label/props bounds are component-specific. Post description ≤2,200 code points, with the provider adapter applying any stricter current rules. Limits do not imply that a script will meet the duration gate.

## 3. Idempotency, concurrency and hashes

Require an `Idempotency-Key` header on application mutations except OAuth initiation. Accept 16–128 printable ASCII characters; recommend a client-generated UUID. Auth routes follow Better Auth behavior. Keys are unique per owner across application mutation routes, not globally across users.

The server hashes method, canonical route including resource IDs, and canonical validated body. A successful mutation and its command receipt commit in the same MongoDB transaction. Same owner/key/hash returns the original sanitized response with `meta.replayed: true` and performs no new work. Reusing the key with another payload/route returns `409 IDEMPOTENCY_KEY_REUSED`. Concurrent duplicates resolve through the unique receipt index and reload the committed receipt. A transient database conflict can return `503`; retry with the same key.

Persist successful receipts for V1 without automatic expiry; do not store signed URLs, OAuth state, tokens or credentials in them. Replays recheck current authentication and access. Replay returns the original command result, not live job state; GET the resource for current status. Rejected validation/authorization requests do not consume keys. Uncertain commit results are resolved by receipt lookup before an operation is attempted again.

`expectedVersion` independently protects mutable resources. A new command with an old version returns `409`; a replay of a previously successful command returns its receipt first. Approval additionally has a durable unique `(projectId, sourceDraftVersion)` constraint, even when the client uses a new key.

`contentHash` covers the saved canonical storyboard, selected voice-preset version and schema/catalog versions, excluding timestamps and validation errors. The server normalizes line endings once before saving, returns the exact saved representation, and preserves those narration bytes during synthesis. Snapshot hashes also cover resolved model/voice/render configuration. Clients submit the displayed hash; they do not calculate their own authority to approve.

## 4. Identity, preferences and catalogs

| Method and route | Input | Successful result |
| --- | --- | --- |
| Better Auth `/api/auth/*` | SDK email/password sign-in and sign-out; internally provisioned users | Framework-managed session; no public self-registration flow |
| `GET /api/me` | None | User ID/display name, workspace ID/version, last-used voice, timezone, connection summary |
| `PATCH /api/me/preferences` | `expectedVersion`, optional `lastVoicePresetId`, `timezone` | `200` updated workspace preferences/version |
| `GET /api/voice-presets` | None | Two curated preset definitions and current eligibility; no provider secrets |
| `GET /api/topic-categories` | None | Stable category IDs and labels for the six PRD categories |
| `GET /api/scene-catalog` | Optional supported `catalogVersion` | Safe editor catalog: patterns, component IDs, editable prop schemas and preview metadata |

Voice preset DTO: `{id, version, label, gender, language, accent, sampleUrl, availability, unavailableReason}`. Availability is `AVAILABLE` or `UNAVAILABLE`; samples are pre-generated, not synthesized by GET. Only a verified eligible preset can be approved. Never silently replace an approved voice. Model IDs remain internal. The current British sample voices do not replace the intended Indian English product requirement.

## 5. Ideas and project creation

| Method and route | Input | Successful result |
| --- | --- | --- |
| `GET /api/ideas` | Pagination; optional `categoryId` | Saved idea summaries |
| `POST /api/ideas` | `topic`, optional `categoryId`, optional `sourceSuggestion: {jobId, suggestionId}` | `201` saved `Idea` |
| `DELETE /api/ideas/:id` | No body | `200 {deleted: true}`; projects already started from it remain intact |
| `GET /api/projects` | Pagination | Project summaries with current generation/delivery summaries |
| `POST /api/projects` | Exactly one of `topic` or `savedIdeaId`, optional category for typed topic, `voicePresetId` | `201` project and empty draft version 1, atomically created |
| `GET /api/projects/:id` | None | `ProjectDetail`: source input, current `Draft`, latest revision/job summary; links to paginated history |
| `GET /api/projects/:id/revisions` | Pagination | Immutable revision summaries, newest first |

A saved idea is copied into the project's source snapshot, not referenced as editable shared content. Each project belongs to the session user's one workspace. The initial draft has `storyboard: null`, selected voice, `approvalReady: false`; original input is retained even if planning fails. Project hard deletion and bulk operations are outside this API version.

Project creation is explicit. This refines the architecture's optional-project planning shorthand: a storyboard planning request requires a project; suggestion planning does not.

## 6. Planning jobs and candidates

`POST /api/planning-jobs` supports a discriminated union:

```json
{
  "kind": "STORYBOARD",
  "projectId": "prj_example",
  "expectedDraftVersion": 1,
  "instruction": "Explain evaporation on sealed ground for a general audience."
}
```

Or `{kind: "SUGGESTIONS", categoryId: "everyday-science", count: 5}` with count 1–10. The selected category is preserved. A storyboard instruction is optional, ≤2,000 code points; input topic and voice come from the saved draft/project rather than another unsaved request body.

Response `202`:

```json
{
  "data": {
    "jobId": "plan_example",
    "kind": "PLANNING",
    "state": "QUEUED",
    "projectId": "prj_example",
    "baseDraftVersion": 1,
    "statusUrl": "/api/jobs/plan_example"
  },
  "meta": {"requestId": "req_example", "replayed": false}
}
```

The worker validates Gemini output against the catalog. If the current draft still matches `baseDraftVersion`, atomically apply the candidate as the next draft version. Otherwise preserve it as a candidate without overwriting edits. Job state becomes `COMPLETE` with `applicationStatus: APPLIED | PENDING_REVIEW | NOT_APPLICABLE`. Suggestions use `NOT_APPLICABLE` and do not mutate any draft.

| Route | Contract |
| --- | --- |
| `GET /api/planning-jobs/:id/result` | `200`: validated candidate storyboard or suggestion list plus application status; `409 JOB_NOT_COMPLETE` while incomplete |
| `POST /api/planning-jobs/:id/apply` | `{expectedDraftVersion}`; apply a pending storyboard candidate to the same project, revalidate current catalog/voice eligibility, increment draft version, return `200 Draft` |

Candidate application is explicit replacement of the displayed draft; the UI must show that consequence. The project identity cannot change. A planning failure keeps original input and error details; retry planning by submitting a new job/key against the current draft. Do not retry a completed stale candidate automatically.

## 7. Draft editing and storyboard contract

`PATCH /api/projects/:id/draft` body: `{expectedVersion, changes: {voicePresetId?, storyboard?}}`. `storyboard`, when present, replaces the full bounded scene array and editable content rather than applying numeric array-index patches. Scene IDs remain stable across ordinary edits. The server retains source provenance; callers cannot overwrite original input, owner, validation status or hashes.

A top-level storyboard contains:

| Field | Type / validation |
| --- | --- |
| `schemaVersion` | Literal `storyboard.v1` |
| `title`, `learningObjective`, `chosenAngle` | Nonempty strings; title ≤120, objective ≤500, angle ≤500 Unicode code points |
| `assumptions` | At most 10 strings, each ≤500 code points, visible during review |
| `sourceRefs` | At most 20 records: source ID, title ≤200 code points, HTTPS citation URL ≤2,048 characters; reference links are not fetched as render assets |
| `scenes` | Ordered scene objects; shape below; unique server-assigned scene/cue IDs |

Scene: `{sceneId, pattern, componentId, heading, eyebrow, narration, visualDirection, estimatedDurationMs, props, assetRefs, cues}`. The architecture's scene example defines the field semantics. Each cue is `{cueId, anchor: {phrase, occurrence}, action, durationMs, params}`. Catalog versions define props/action schemas. Scene narration is nonempty and ≤1,000 code points, heading ≤120, eyebrow ≤80, visual direction ≤1,000; total narration still follows the global limit. Estimated scene duration is 1,000–30,000 ms and cue duration 1–30,000 ms; actual duration is measured later. Occurrence is a positive integer. Source IDs must resolve in the storyboard source list; asset/catalog IDs must resolve within the permitted catalog. New scene/cue inputs may omit their IDs; the save response supplies server-generated IDs. Existing IDs must belong to that draft or an explicitly applied candidate.

Preserve structurally valid edits even if their narration breaks a cue or a label overflows: return `200`, increment the version, and mark `approvalReady: false` with semantic validation errors. Reject malformed structure, unknown executable fields and over-limit payloads with `422` without saving. Unsupported visual directions can be retained as text, but approval requires an actual supported component.

Draft DTO:

```json
{
  "projectId": "prj_example",
  "version": 8,
  "contentHash": "sha256-example",
  "voicePresetId": "voice_male_en_in",
  "voicePresetVersion": 1,
  "catalogVersion": "catalog.v1",
  "storyboard": null,
  "approvalReady": false,
  "validationErrors": [
    {"path": "storyboard", "code": "STORYBOARD_REQUIRED", "message": "Generate or save a storyboard before approving."}
  ],
  "updatedAt": "2026-12-08T11:00:00.000Z"
}
```

The null storyboard here demonstrates an empty draft. A populated draft returns the complete storyboard, not just an error summary. Catalog preview is client-side React using these validated props and representative component states; it creates no audio or generation job.

## 8. Approval, revisions and retry

`POST /api/projects/:id/approve`:

```json
{"expectedVersion": 8, "contentHash": "sha256-example"}
```

Return `202` for a newly queued revision, or `200` for a matching already-existing revision under a new key. An exact receipt replay preserves its original status. Response data: `{revisionId, sourceDraftVersion, generationJobId, state, statusUrl}`.

The approval transaction freezes the exact saved content, selected voice/model settings, schema/catalog/design/composition versions, asset hashes and renderer build, and queues one generation job. No provider call occurs in that transaction. Require a nonempty valid storyboard and current eligibility. An older unapproved draft returns `409`; replay of an already approved matching version returns its original revision even if a newer draft now exists. A hash mismatch always conflicts.

| Method and route | Input | Result |
| --- | --- | --- |
| `GET /api/revisions/:id` | None | `RevisionDetail`: approved storyboard, source version, state, named stage, measured duration/format when known, errors, winning asset availability |
| `POST /api/revisions/:id/retry` | `{expectedJobVersion}` | `202` same job/revision requeued only from recoverable `FAILED`; retain checkpoints |
| `POST /api/projects/:id/draft-from-revision` | `{revisionId, expectedVersion}` | `200` new draft version copied from that project's revision, with validations rerun |

`NEEDS_REVIEW` requires a new draft and approval, not a retry of unchanged invalid content. A currently running job or Ready revision cannot be restarted. Provider settings fixed in a revision cannot be silently replaced by a retry; changed voice/model/render configuration requires a new approved revision.

## 9. Job polling and media

`GET /api/jobs/:id` resolves only known server-generated planning/generation job IDs, scopes by owner, and returns:

```json
{
  "data": {
    "id": "gen_example",
    "kind": "GENERATION",
    "revisionId": "rev_example",
    "version": 12,
    "state": "RUNNING",
    "stage": "RENDERING",
    "stageProgress": {"completed": 600, "total": 2250, "unit": "frames"},
    "attempt": 1,
    "retryAt": null,
    "error": null,
    "updatedAt": "2026-12-08T11:00:00.000Z",
    "pollAfterMs": 2000
  },
  "meta": {"requestId": "req_example", "replayed": false}
}
```

Planning states: `QUEUED`, `RUNNING`, `RETRY_WAIT`, `FAILED`, `COMPLETE`. Generation states: `QUEUED`, `RUNNING`, `RETRY_WAIT`, `FAILED`, `NEEDS_REVIEW`, `READY`. Stages are `NARRATING`, `ALIGNING`, `RENDERING`, `VALIDATING`, `UPLOADING`; stage is null before first claim. `stageProgress` is null when unknown. Workers do not expose lease tokens, private checkpoints or provider trace payloads.

On a successful GET, an underlying failed job remains an HTTP `200` resource with `state: FAILED` and a sanitized error `{code, message, retryable, action, sceneIds?}`. HTTP errors describe failure to perform the GET itself. Poll around two seconds while active, back off in background, stop on terminal state, and honor `pollAfterMs`.

`GET /api/revisions/:id/media?purpose=playback|download` returns `{url, expiresAt, filename, contentType, durationMs, width, height, fps}`. Both purposes point to the same verified export. Download changes content disposition only. Return `409 REVISION_NOT_READY` before Ready and `503 ASSET_UNAVAILABLE` if a committed object is missing/unreadable. Mint URLs at request time; never store them in a command receipt. Browser range requests/seek and CORS are verified against R2. Expiry requires fetching a new URL; the client can preserve its current playhead.

## 10. Instagram connection lifecycle

| Route | Contract |
| --- | --- |
| `GET /api/connections/instagram` | `200` active connection summary or `null`: ID, version, provider account ID, handle, auth state and capabilities |
| `POST /api/connections/instagram/oauth/start` | `{expectedActiveConnectionId, expectedConnectionVersion}`; nulls when none. Returns `authorizationUrl` and short expiry; does not switch an existing connection |
| `GET /api/connections/instagram/oauth/callback` | Provider code/state; verify session binding, expiry and one-time state, exchange tokens server-side, resolve account, redirect to an allowlisted app path |
| `POST /api/connections/instagram/disconnect` | `{connectionId, expectedVersion}` with idempotency key; invalidate connection locally, pause affected pending deliveries, attempt provider revocation separately |

OAuth start is exempt from command-receipt idempotency because its response contains short-lived state. A repeat creates a fresh attempt, with bounded outstanding attempts. Each attempt pins the expected current connection; a delayed callback cannot replace a newer connection. On callback conflict, discard credentials and ask the creator to restart. Never return access/refresh tokens to the browser or redirect arbitrary URLs.

Successful reconnect to the same active provider account can refresh credentials without changing identity version. Different-account replacement atomically deactivates the old record and creates a new ID. Disconnect/revocation changes connection version/state; delivery guards detect stale references. Callback replay returns a safe completion/conflict redirect, not another token exchange after successful consumption.

## 11. Delivery commands and timezone semantics

`POST /api/deliveries` with idempotency key:

```json
{
  "revisionId": "rev_example",
  "connectionId": "conn_example",
  "expectedConnectionVersion": 2,
  "description": "Where does a puddle go? A quick explanation of evaporation.",
  "mode": "SCHEDULED",
  "schedule": {
    "localDateTime": "2026-12-10T18:30:00",
    "timeZone": "Asia/Kolkata",
    "utcOffsetMinutes": 330
  }
}
```

For `mode: NOW`, omit schedule. Resolve Ready revision to its exact winning asset server-side; confirm owner and intended connection. Return `201 Delivery` once persisted, not once publicly posted. The example resolves to `2026-12-10T13:00:00.000Z`.

For scheduled delivery, require an IANA zone and local time without an embedded offset. `utcOffsetMinutes` is optional for unambiguous times and required to select one of two valid instants during a DST overlap. Validate any supplied offset against the zone. Reject nonexistent local times with `422 INVALID_LOCAL_TIME`; return valid offset choices for `422 AMBIGUOUS_LOCAL_TIME`. Require the resolved instant to be in the future at commit time. Replays return the original receipt even if that scheduled instant is now in the past.

Delivery DTO: `{id, version, revisionId, assetId, connectionId, connectionVersion, account: {id, handle}, description, mode, schedule: {localDateTime, timeZone, utcOffsetMinutes, dueAtUtc} | null, state, error, publication: {mediaId, permalink, publishedAt} | null, createdAt, updatedAt}`. Immediate deliveries also have an internal eligibility instant but `schedule: null` in the DTO. A public link appears only after provider confirmation and when available.

| Method and route | Contract |
| --- | --- |
| `GET /api/deliveries` | Pagination; optional `projectId`, `revisionId`, `state`; all owner-scoped |
| `GET /api/deliveries/:id` | Current `Delivery` |
| `PATCH /api/deliveries/:id` | `expectedVersion` and one action below; `200` updated Delivery |

Allowed action payloads:

- `{action: "CANCEL"}`: pending `SCHEDULED`/`QUEUED`, or `NEEDS_ATTENTION` proven safe to abandon.
- `{action: "RESCHEDULE", schedule: {...}}`: pending, or safely unpublished `NEEDS_ATTENTION`; reset eligibility, preserve revision/account/description.
- `{action: "PUBLISH_NOW"}`: pending, or safely unpublished `NEEDS_ATTENTION`; queue immediately.
- `{action: "UPDATE_DESCRIPTION", description}`: pending before worker claim.
- `{action: "REBIND_CONNECTION", connectionId, expectedConnectionVersion}`: only connection-related `NEEDS_ATTENTION`, same immutable provider account ID, no unresolved publish intent; remain Needs attention until explicit reschedule/publish-now.

`expectedVersion` is required for every action. If the worker won the claim, return `409 DELIVERY_ALREADY_CLAIMED`. `PUBLISHING`, `CHECKING` and `PUBLISHED` cannot be cancelled, rescheduled or retried through this API. Uncertain publication has no creator-facing force-retry endpoint. Safety requires no publish attempt, or provider/operator evidence of nonpublication; age alone is not evidence.

Delivery states: `SCHEDULED`, `QUEUED`, `PREPARING`, `PUBLISHING`, `CHECKING`, `PUBLISHED`, `CANCELLED`, `NEEDS_ATTENTION`. Read `NEEDS_ATTENTION` reason/action to distinguish missed schedule, expired permission and uncertain publication. Switching accounts requires a separate explicit new delivery after safely cancelling the old instruction; a connection change never redirects it.

## 12. Error catalog

| HTTP | Code examples | Client behavior |
| --- | --- | --- |
| 400 | `INVALID_JSON`, `INVALID_CURSOR`, `IDEMPOTENCY_KEY_REQUIRED` | Fix malformed request |
| 401 / 403 | `UNAUTHENTICATED`, `ACCESS_NOT_APPROVED` | Sign in / contact internal operator |
| 404 | `RESOURCE_NOT_FOUND` | Show unavailable without disclosing ownership |
| 409 | `DRAFT_VERSION_CONFLICT`, `CONTENT_HASH_MISMATCH`, `JOB_VERSION_CONFLICT`, `IDEMPOTENCY_KEY_REUSED` | Refresh or fix key/payload; do not overwrite silently |
| 409 | `REVISION_NOT_READY`, `JOB_NOT_COMPLETE`, `RETRY_NOT_ALLOWED`, `DELIVERY_ALREADY_CLAIMED`, `CONNECTION_CHANGED`, `PUBLICATION_UNRESOLVED` | Show current state and permitted next action |
| 413 / 422 | `BODY_TOO_LARGE`, `VALIDATION_FAILED`, `STORYBOARD_NOT_APPROVABLE`, `VOICE_UNAVAILABLE`, timezone errors | Highlight field/scene errors; preserve edits |
| 429 | `RATE_LIMITED`, `QUEUE_LIMIT_REACHED` | Honor `Retry-After`; retain user input |
| 503 | `DEPENDENCY_UNAVAILABLE`, `ASSET_UNAVAILABLE`, `TRANSACTION_RETRY_REQUIRED` | Retry reads or repeat mutation with same key |

Async job error codes include `PLANNER_INVALID_OUTPUT`, `PROVIDER_ACCESS_DENIED`, `ALIGNMENT_UNRESOLVED`, `DURATION_OUT_OF_RANGE`, `RENDER_FAILED`, `UPLOAD_FAILED`. Delivery errors include `MISSED_SCHEDULE`, `CONNECTION_REVOKED`, `PREPARATION_FAILED`, `PUBLICATION_UNRESOLVED`. Retryability is determined by categorized evidence, not by the UI guessing from the message.

## 13. Contract verification and implementation order

First implement schemas/DTOs and generate an OpenAPI specification from the same validators; this Markdown is the design source until executable schemas exist. Add routes around shared domain functions, then implement workers.

Required contract checks: unknown-field rejection; cross-owner 404; idempotency-key replay/conflict and concurrent requests; lost approval response; stale draft/hash conflict; stale planning result application; invalid cue saved but approval blocked; retry preserving revision; Ready-only signed URLs; ambiguous schedules; cancel/claim race; account replacement; uncertain-publication retry rejection. Use a real replica-set integration test for transactions and unique-key races, plus provider mocks for API behavior and authorized live integration tests separately.

Do not treat endpoint creation as proof of provider integration. The current repository still contains renderer prototypes, not this application API.
