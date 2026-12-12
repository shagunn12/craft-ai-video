# craft AI video — Database design

**Version:** Internal V1 · design revision 1 · 8 December 2026  
**Status:** Partially implemented; provisioning and project persistence are live locally
**Related:** [API design](API_DESIGN.md) · [System architecture](SYSTEM_DESIGN_ARCHITECTURE.md) · [Pipeline design](PIPELINE_TECHNICAL_DESIGN.md)

## Implemented subset — 12 December 2026

The configured craft database on the existing cluster now contains the private owner/workspace and Better Auth adapter records. `scripts/provision-owner.ts` provisions allowlist membership and the workspace, and idempotently creates unique indexes for normalized allowlist email, workspace owner, draft project, command receipt owner/request key, auth email and session token, plus the owner/creation-time project listing index. This is setup provisioning, not a complete versioned migration framework or collection-validation deployment.

Project creation atomically writes `projects`, `drafts` and `command_receipts`. Application IDs are UUID strings; auth IDs are managed by Better Auth and normalized to strings for ownership. Initial drafts store a null storyboard, chosen voice and `approvalReady:false`. Their placeholder content hash is not yet the canonical approval hash specified below; approval remains disabled until that contract is implemented. Workspace preferences are initialized but have no editing API yet. Job, media, publishing and saved-idea collections remain planned.

## 1. Storage decisions and invariants

Use MongoDB for application records, queues, checkpoints and ownership; private Cloudflare R2 for media and large alignment/manifest payloads. Use the official MongoDB Node driver in application repositories. Better Auth owns its own adapter collections. Use a replica set in development/integration tests as well as hosting because approval and several commands require multi-document transactions. [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/)

Keep a single database initially, with logical module boundaries and independently running workers. No Redis or separate queue store is needed for internal V1. Database collections are not externally addressable APIs.

Required invariants:

1. Every tenant application record has an owner; pre-provisioning allowlist entries and deployment/migration metadata are system-scoped. Resource joins preserve tenant ownership.
2. One workspace per owner; one current draft per project; no embedded unbounded revision histories.
3. One revision per approved project/draft version and one generation job per revision.
4. Approved content/configuration are immutable; generation outcome may advance separately.
5. Only the current unexpired claim can commit a checkpoint or generation outcome.
6. Ready points to a verified immutable MP4; it is never inferred from the presence of an uploaded object alone.
7. A delivery pins its revision, asset and provider account; editing a project or switching accounts cannot redirect it.
8. A command's successful database writes and idempotency receipt commit together.
9. MongoDB transactions cannot include provider/R2 side effects; persist intent/checkpoints and reconcile failures explicitly.
10. Raw provider credentials, signed media URLs and unbounded provider responses never appear in browser DTOs or ordinary logs.

## 2. Entity relationships

```mermaid
erDiagram
    AUTH_USER ||--|| WORKSPACE : owns
    WORKSPACE ||--o{ IDEA : saves
    WORKSPACE ||--o{ PROJECT : contains
    PROJECT ||--|| DRAFT : edits
    PROJECT ||--o{ REVISION : approves
    PROJECT o|--o{ PLANNING_JOB : plans
    REVISION ||--|| GENERATION_JOB : generates
    REVISION }o--o{ ASSET : references
    AUTH_USER ||--o{ CONNECTION : connects
    CONNECTION ||--o{ DELIVERY : targets
    REVISION ||--o{ DELIVERY : publishes
    AUTH_USER ||--o{ COMMAND_RECEIPT : deduplicates
    AUTH_USER ||--o{ OAUTH_ATTEMPT : authorizes
```

Suggestion jobs have no project. A verified narration/alignment pair may be reused by multiple revisions of the same owner/project. `producingRevisionId` describes provenance, not exclusive asset ownership. Historical connections remain after a new active connection replaces them.

## 3. Common data conventions

| Field/type | Convention |
| --- | --- |
| `_id` | Application-generated opaque string, prefixed UUID; exposed as `id`/resource-specific ID in DTOs |
| `ownerId` | Exact stable user ID from the pinned Better Auth adapter/session mapping; never inferred from email |
| `workspaceId` | The owner's unique workspace; verify relationship on writes |
| `docSchemaVersion` | Integer document format version, initially `1`; distinct from content schema versions |
| `createdAt`, `updatedAt` | BSON Date in UTC; serialized to RFC 3339 at API boundary |
| `version` | Integer optimistic-concurrency counter; starts at 1, increases on user-visible content/state mutations |
| `contentHash`, `inputHash`, `sha256` | Lowercase SHA-256 hex over defined canonical bytes |
| Frame/time values | Integers; normalized audio timestamps use microseconds, frame ranges are half-open |
| Money/credits | No billing or metering schema in V1 |
| Optional values | Required nullable fields use explicit null consistently; optional provenance fields may be absent |

All listed collections require `_id`, `docSchemaVersion`, `createdAt`, `updatedAt` unless explicitly stated otherwise. Tenant collections also require `ownerId`; descendants of a workspace require `workspaceId`. `access_allowlist` is system-scoped because it can precede user creation. Examples abbreviate IDs/hashes and display BSON dates as ISO strings for readability.

Canonical JSON serialization sorts object keys and preserves array order; normalize line endings once at save, never arbitrarily trim narration later. Use a versioned hash implementation. Separate storyboard content hash, frozen snapshot hash, audio input hash and binary object checksum: they establish different identities.

MongoDB does not enforce foreign keys. Repository/domain transactions verify all referenced owners, project IDs, component versions and lifecycle states. Zod enforces strict request and internal schemas; collection validators enforce required fields, types and enums against accidental out-of-band writes. Content documents are bounded to 256 KiB by application policy. Do not store MP4/audio bytes, raw character arrays or unbounded logs inside project documents.

## 4. Collection catalog

### 4.1 Authentication and internal access

Better Auth manages users, credentials/accounts, sessions and verification records using the pinned adapter schema. Do not create a second password store or manually rename its fields. Configure indexes via the adapter's documented setup and integration tests. [Better Auth MongoDB adapter](https://better-auth.com/docs/adapters/mongo)

`access_allowlist`: `normalizedEmail: string`, `enabled: boolean`, `provisionedBy: string`, `disabledAt: Date|null`. Unique normalized email using the same canonicalization as authentication, without provider-specific plus-address guessing. Internal tooling provisions entries; no invitation-management UI. Enforce allowlist at signup/provisioning and on authenticated access. Account email changes are not a V1 UI feature.

The allowlist is consulted for application commands and again before workers start new paid/public side effects. An owner removed from access cannot keep publishing through an old scheduled job. Preserve their data and mark blocked work with an actionable internal-access error.

### 4.2 `workspaces`

Fields: `ownerId`, `version`, `preferences: {lastVoicePresetId: string|null, timeZone: string}`. One workspace is provisioned idempotently for each internal account. Catalogs for voices, topic categories, components and renderer builds are versioned deployment data, not user-editable collections in V1.

### 4.3 `ideas`

Fields: `ownerId`, `workspaceId`, `topic: string`, `categoryId: string|null`, `source: TYPED | SUGGESTION`, optional `sourceSuggestion: {jobId, suggestionId}`. Suggestions are copied when saved. Deleting an idea does not change an existing project's copied input or remove the source planning result.

### 4.4 `projects`

Fields:

| Field | Type / responsibility |
| --- | --- |
| `ownerId`, `workspaceId` | Required tenant scope |
| `format` | Literal `EXPLAINER` |
| `source` | Immutable `{kind: TYPED|SAVED_IDEA, originalTopic, categoryId, savedIdeaId?}` snapshot |
| `draftId` | Required reference to the one current draft |
| `latestRevisionId` | Nullable last-approved revision reference |
| `latestReadyRevisionId` | Nullable highest approved draft-version revision that has become Ready |
| `displayTitle` | Current draft title or initial topic summary; display projection, not authoritative approved content |

Create project and draft together. Do not store a single overloaded project status that confuses draft editing, generation and multiple deliveries. Derive dashboard summaries from current jobs/revisions/deliveries. Update `latestReadyRevisionId` only when the completing revision has a higher `sourceDraftVersion`, so an older slow job cannot replace a newer result.

### 4.5 `drafts`

Fields: `projectId`, owner/workspace, `version`, `voicePresetId`, `voicePresetVersion`, `catalogVersion`, `storyboard: Storyboard|null`, `contentHash`, `approvalReady: boolean`, `validationErrors: ValidationIssue[]`, `lastApproval: {draftVersion, revisionId, contentHash, approvedAt}|null`.

`Storyboard` contains title, learning objective, chosen angle, assumptions, source references and ordered scenes as defined in [API design](API_DESIGN.md). Selected voice is stored on the draft, not redundantly inside every scene. A new project begins at version 1 with null storyboard. Edits increment version and recompute hash/validation. The last-approval marker may describe an older version; it does not make later edits approved.

Structural/schema violations reject the save. Semantically broken but structurally valid drafts are persisted with `approvalReady: false` so creators do not lose edits. Approval independently reruns the checks; it does not trust a stale boolean.

### 4.6 `planning_jobs`

Fields:

- Identity: owner/workspace, `kind: STORYBOARD|SUGGESTIONS`, `projectId: string|null`, `baseDraftVersion: number|null`.
- Input: bounded `inputSnapshot`, `inputHash`, `requestKey`, `requestHash`, pinned `plannerConfig: {modelId, promptVersion, catalogVersion, adapterVersion}`.
- Execution: shared job fields in section 5.
- Result: `result: {storyboard? , suggestions?}|null`, `applicationStatus: APPLIED|PENDING_REVIEW|NOT_APPLICABLE|null`, `appliedDraftVersion: number|null`.
- Completion: `completedAt: Date|null`; sanitized error plus private raw-response asset reference if retained.

STORYBOARD requires a project/base version and produces a candidate. SUGGESTIONS requires null project/base version and a bounded list of suggestion IDs/topics/descriptions/category. A completed candidate is immutable even if later applied. Record its application status/version as separate metadata. No unbounded list of candidate attempts inside the project.

### 4.7 `revisions`

```json
{
  "_id": "rev_example",
  "docSchemaVersion": 1,
  "ownerId": "usr_example",
  "workspaceId": "ws_example",
  "projectId": "prj_example",
  "sourceDraftVersion": 8,
  "sourceContentHash": "sha256-example",
  "snapshotHash": "sha256-snapshot-example",
  "snapshot": {
    "storyboard": {"schemaVersion": "storyboard.v1", "title": "Where does a puddle go?", "scenes": []},
    "voice": {"presetId": "voice_male_en_in", "presetVersion": 1, "providerVoiceId": "resolved-provider-id", "modelId": "eleven_multilingual_v2", "settings": {"stability": 0.5, "similarityBoost": 0.75}},
    "render": {"compositionVersion": "explainer.v1", "designVersion": "cream-teal.v1", "catalogVersion": "catalog.v1", "rendererBuildId": "build-example", "containerDigest": "sha256-container-example", "fontManifestHash": "sha256-font-example", "fps": 30, "width": 1080, "height": 1920},
    "normalizationVersion": "text.v1",
    "adapterVersions": {"speech": "elevenlabs.v1", "timeline": "timeline.v1"},
    "planningProvenance": {"jobId": "plan_example", "modelId": "configured-and-verified-model", "promptVersion": "planner.v1"}
  },
  "outcome": {"state": "QUEUED", "audioAssetId": null, "alignmentAssetId": null, "manifestAssetId": null, "captionAssetId": null, "videoAssetId": null, "durationMs": null, "error": null},
  "approvedAt": "2026-12-08T11:00:00.000Z",
  "createdAt": "2026-12-08T11:00:00.000Z",
  "updatedAt": "2026-12-08T11:00:00.000Z"
}
```

This abbreviated example demonstrates storage separation; its empty scenes are not a valid approvable storyboard. Production snapshots contain the entire validated storyboard, asset catalog hashes and complete provider/render settings. Pin planner provenance when available; generation retry never calls the planner to reinterpret approved content.

Only `outcome` and operational `updatedAt` may change after insertion. Source version, all hashes, snapshot and approval time are immutable. Stage progress belongs to the generation job. Mirror terminal/current generation state in outcome atomically with job state changes; expose a consistent read rather than writing two independent statuses.

### 4.8 `generation_jobs`

Fields: owner/workspace/project, `revisionId`, shared job fields, `stage: NARRATING|ALIGNING|RENDERING|VALIDATING|UPLOADING|null`, `checkpoints` and `progress`.

Checkpoint map: `{audio?: {assetId, alignmentAssetId, inputHash}, timeline?: {assetId, captionsAssetId, inputHash}, export?: {assetId, inputHash}}`. Entries are references to complete verified artifacts, not partial buffers. Each checkpoint records producing stage/build, checksum-backed asset IDs and the relevant input fingerprint. Persist progress as `{completed, total, unit}` or null, with throttled updates; do not increment approval/draft versions when progress changes.

One job remains associated with a revision across automatic and explicit retries. Store `retryGeneration` to distinguish owner-requested retry cycles without deleting previous attempt history. FAILED → QUEUED requires a recoverable cause and unchanged frozen config. `NEEDS_REVIEW` requires a new revision.

### 4.9 `assets`

Fields: owner/workspace/project, `producingRevisionId: string|null`, `producingJobId`, `attemptId`, `role`, `objectKey`, `mimeType`, `sizeBytes`, `sha256`, `inputHash`, `verified: boolean`, `availability: AVAILABLE|MISSING`, `verifiedAt`, `technicalMetadata`, `provenance`.

Roles: `NARRATION`, `ALIGNMENT`, `TIMELINE`, `CAPTIONS`, `VIDEO`, `PLANNER_RESPONSE`. Planning-response assets can have null project for suggestions; all generation artifacts require project/revision scope. Private provider responses are never returned by normal asset APIs. Catalog illustrations/fonts are versioned build assets with their own manifest; they are not creator uploads in V1.

Write immutable object bytes before metadata is committed. `technicalMetadata` includes duration, dimensions, frame rate, codecs and measured audio levels where relevant. Only verified Available assets can become checkpoints or be reused. Availability may later change to Missing without changing the immutable content identity. R2 ETags are not substituted for explicit SHA-256.

Audio reuse is restricted to matching owner/project and input hash across exact script/separators, voice/model/settings, normalization and adapter versions. Each revision references the winning pair directly. No asset deletion API or reference-counting subsystem is needed in V1; preserve every registered asset and clean only unregistered orphan objects with safeguards in section 10.

### 4.10 `connections`

Fields: owner/workspace, `provider: INSTAGRAM`, immutable `providerAccountId`, `handle`, `version`, internal `guardVersion: number`, `active: boolean`, `authState: CONNECTED|EXPIRED|REVOKED|DISCONNECTED`, `capabilities`, `credentials: {ciphertext, nonce, tag, keyVersion, tokenExpiresAt}`, `lastVerifiedAt`, `disconnectedAt`.

Encrypt credential payload with authenticated encryption and an external secret/key manager. Do not store the encryption key in MongoDB. Refreshing credentials for the same still-active identity updates credential metadata without invalidating identity version. Revoking/disconnecting increments version and sets inactive; a different-account connection is always a new record. Reconnect after disconnection may create a new record for the same provider account; affected deliveries require explicit rebind to that same account.

### 4.11 `deliveries`

Fields:

| Group | Fields |
| --- | --- |
| Pinned content | `ownerId`, `workspaceId`, `projectId`, `revisionId`, `assetId`, `description` |
| Pinned destination | `connectionId`, `connectionVersion`, immutable `providerAccountId`, `accountHandleSnapshot` |
| Schedule | `mode: NOW|SCHEDULED`, `dueAtUtc: Date`, `localDateTime: string|null`, `timeZone: string|null`, `utcOffsetMinutes: number|null` |
| Concurrency | `version`, `requestKey`, `requestHash`, `state`, `leaseEpoch`, `leaseToken`, `leaseOwner`, `leaseExpiresAt` |
| Preparation | `nextAttemptAt`, `attempts`, `containerId`, `containerCreatedAt`, `preparationState` |
| Public side effect | `publishIntent: {attemptId, containerId, accountId, createdAt}|null`, `publication: {mediaId, permalink, publishedAt}|null` |
| Recovery | `reconciliation: {state: NOT_REQUIRED|PENDING|CONFIRMED_PUBLISHED|CONFIRMED_UNPUBLISHED|UNRESOLVED, checkedAt, evidenceRef}|null`, `error`, `completedAt` |

State enum matches [API delivery states](API_DESIGN.md). A schedule pins content/account but may have its future time or description changed before claim. Rebinding credentials requires the same provider account, safe nonpublication evidence and explicit owner action. Save public-post intent before calling Meta. No database uniqueness rule can guarantee external exactly-once publishing after a network failure.

For `NOW`, `dueAtUtc` is server acceptance time and local fields are null. For scheduled mode all local fields are populated after timezone resolution. Rescheduling rewrites those fields atomically and increments version. Keep prior request/result evidence in command receipts and job attempts rather than an unbounded delivery history array.

### 4.12 `command_receipts`

Fields: owner, `requestKey`, `requestHash`, `operation`, `resourceIds`, `httpStatus`, `responseData`, `completedAt`. No mutable pending receipt is necessary: domain writes and the completed receipt commit in one transaction. `responseData` is a bounded sanitized DTO, never a signed URL or token. Use a new response request ID on replay. Persist receipts indefinitely for the small internal V1; no TTL could silently allow a key to create a second delivery later.

The receipt's uniqueness is `(ownerId, requestKey)` across all application mutation operations. Planning/delivery records additionally retain their own request-key uniqueness as defense in depth. Approval's natural project/version uniqueness also works when the client submits a different key.

### 4.13 `oauth_attempts`

Fields: owner, `stateHash`, `sessionBindingHash`, `expectedActiveConnectionId: string|null`, `expectedConnectionVersion: number|null`, `status: PENDING|EXCHANGING|COMPLETE|FAILED`, `expiresAt: Date`, `returnPath` from an allowlist, `resultConnectionId: string|null`.

Store a hash of random OAuth state, not a reusable bearer state string. Callback atomically claims a Pending unexpired attempt before exchanging. A crash after an uncertain token exchange requires safe restart rather than repeated blind exchange. Final connection mutation is conditional on the pinned existing connection and one-time attempt status. Concurrent callbacks cannot switch accounts twice. Expired attempts are rejected by application checks regardless of when TTL cleanup runs.

### 4.14 `job_attempts` and `schema_migrations`

`job_attempts`: owner/workspace, `jobKind: PLANNING|GENERATION|DELIVERY`, `jobId`, `attemptId`, `stage`, `leaseEpoch`, `retryGeneration`, `startedAt`, `finishedAt`, `status`, `inputHash`, provider request ID if available, `artifactIds`, sanitized `error`. Record an attempt before external work. Use separate documents for each execution/stage rather than an ever-growing job array. Never put secrets or raw narration in attempt logs.

`schema_migrations`: deployment-global `_id` migration name, checksum, status, started/completed times, runner identity. Used only by versioned migration tooling, not user APIs.

## 5. Shared queue fields and state

```typescript
type JobExecution = {
  version: number;
  state: string; // Collection-specific enum enforced by validator
  nextAttemptAt: Date;
  attempts: number;
  retryGeneration: number;
  leaseEpoch: number;
  leaseToken: string | null;
  leaseOwner: string | null;
  leaseExpiresAt: Date | null;
  heartbeatAt: Date | null;
  error: {
    code: string;
    message: string;
    retryable: boolean;
    action: string;
    sceneIds?: string[];
  } | null;
};
```

Initialize queued jobs with attempts/epoch/retryGeneration zero and no lease. Planning and generation states match the API. Claims and meaningful stage/state changes increase job version; heartbeat-only renewal does not. Keep attempts and state changes even when a job becomes terminal. Use server-evaluated time for claim/expiry decisions and operate hosts with synchronized clocks.

Default starting values from the architecture: 120-second lease, 20-second heartbeat, one render slot per worker, up to three automatic attempts per transient stage/retry cycle. Persist stage attempt accounting so unrelated completed stages do not consume another stage's retry allowance. These settings require measured tuning.

## 6. Index plan and query coverage

Indexes below are in addition to MongoDB's `_id` index. `U` means unique; `P` means partial. Owner predicates are mandatory even when a unique resource ID is already known. List APIs use descending creation-time order with ID tie-breaker.

| Collection | Key / options | Query or invariant |
| --- | --- | --- |
| `access_allowlist` | `{normalizedEmail: 1}` U | Internal access check |
| `workspaces` | `{ownerId: 1}` U | One workspace per user |
| `ideas` | `{ownerId: 1, createdAt: -1, _id: -1}` | Saved ideas list |
| `ideas` | `{ownerId: 1, categoryId: 1, createdAt: -1, _id: -1}` | Category-filtered ideas |
| `projects` | `{ownerId: 1, createdAt: -1, _id: -1}` | Project pagination |
| `drafts` | `{projectId: 1}` U | One current draft |
| `planning_jobs` | `{ownerId: 1, requestKey: 1}` U | Duplicate planning request |
| `planning_jobs` | `{ownerId: 1, projectId: 1, createdAt: -1}` | Planning history/diagnostics |
| `revisions` | `{projectId: 1, sourceDraftVersion: 1}` U | One approval per version |
| `revisions` | `{ownerId: 1, projectId: 1, createdAt: -1, _id: -1}` | Revision pagination |
| `generation_jobs` | `{revisionId: 1}` U | One generation job per revision |
| `planning_jobs`, `generation_jobs` | `{state: 1, nextAttemptAt: 1, createdAt: 1}` | Eligible work; scan each eligible state separately |
| `planning_jobs`, `generation_jobs` | `{state: 1, leaseExpiresAt: 1}` | Expired Running recovery |
| `assets` | `{objectKey: 1}` U | One record per immutable object |
| `assets` | `{ownerId: 1, projectId: 1, role: 1, inputHash: 1, verified: 1, availability: 1}` | Compatible audio checkpoint lookup |
| `connections` | `{ownerId: 1}` U, P `{active: true}` | One active connection per owner |
| `connections` | `{ownerId: 1, providerAccountId: 1, createdAt: -1}` | Account history and explicit rebind |
| `deliveries` | `{ownerId: 1, requestKey: 1}` U | Duplicate delivery instruction |
| `deliveries` | `{state: 1, dueAtUtc: 1, _id: 1}` | Due Scheduled/Queued scan |
| `deliveries` | `{state: 1, nextAttemptAt: 1, _id: 1}` | Preparation retry/reconciliation scan |
| `deliveries` | `{state: 1, leaseExpiresAt: 1}` | Recover expired delivery claims |
| `deliveries` | `{ownerId: 1, createdAt: -1, _id: -1}` | Delivery pagination |
| `deliveries` | `{ownerId: 1, projectId: 1, createdAt: -1, _id: -1}` | Project deliveries |
| `deliveries` | `{ownerId: 1, revisionId: 1, createdAt: -1, _id: -1}` | Revision deliveries |
| `deliveries` | `{ownerId: 1, state: 1, createdAt: -1, _id: -1}` | Status-filtered deliveries |
| `deliveries` | `{connectionId: 1, state: 1}` | Pause pending work after disconnect |
| `command_receipts` | `{ownerId: 1, requestKey: 1}` U | Mutation replay across all routes |
| `oauth_attempts` | `{stateHash: 1}` U | One-time callback lookup |
| `oauth_attempts` | `{ownerId: 1, status: 1, expiresAt: 1}` | Outstanding attempt limit |
| `oauth_attempts` | `{expiresAt: 1}`, TTL 0 | Cleanup expired authorization attempts |
| `job_attempts` | `{jobKind: 1, jobId: 1, attemptId: 1, stage: 1}` U | One execution-stage record |
| `job_attempts` | `{jobKind: 1, jobId: 1, startedAt: -1}` | Ordered diagnostic history |

Example migration statements (illustrative, not executed):

```javascript
db.revisions.createIndex(
  { projectId: 1, sourceDraftVersion: 1 },
  { unique: true, name: "one_revision_per_draft_version" }
);
db.connections.createIndex(
  { ownerId: 1 },
  { unique: true, partialFilterExpression: { active: true }, name: "one_active_connection" }
);
db.oauth_attempts.createIndex(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: "expire_oauth_attempts" }
);
```

Partial indexes enforce uniqueness only for matching documents; active-connection lookups include `active: true`. [MongoDB partial indexes](https://www.mongodb.com/docs/manual/core/index-partial/)

TTL cleanup is asynchronous, not an authorization or scheduling clock. Explicitly compare expiry during OAuth processing; never TTL-delete jobs, revisions, deliveries or receipts. [MongoDB TTL indexes](https://www.mongodb.com/docs/manual/core/index-ttl/)

Use `explain()` on actual owner-filtered pagination and claim queries before release. Multiple optional delivery filters may use the most selective index and post-filter at internal scale; add measured compound indexes rather than every possible combination. Do not add an owner prefix to global worker queue indexes when workers intentionally claim across owners.

## 7. Transactions and consistency

Use primary reads for read-after-write user commands, snapshot read concern within transactions, and majority write concern for approval, receipts, lease claims and critical state transitions. Use the driver transaction retry behavior and explicitly resolve unknown commit outcomes through durable IDs/receipts. No external calls inside transaction callbacks, which can rerun.

| Operation | Atomic writes / checks |
| --- | --- |
| Provision workspace | Insert unique owner workspace, or return existing; auth provisioning uses an idempotent hook/reconciliation rather than pretending its separate adapter write is in the same transaction |
| Create project | Copy authorized source input; insert project + empty draft + command receipt |
| Save draft/preferences | Check owner and expected version; update content/hash/validation or preferences; insert receipt |
| Submit planning | Verify project/base version for STORYBOARD; insert input snapshot job + receipt |
| Finish planning | Fence worker claim; save immutable candidate; conditionally apply to matching draft/version; update project title/job state/application metadata atomically |
| Explicit candidate apply | Verify owner/project, completed pending candidate and expected draft; replace draft/increment version; mark candidate applied; receipt |
| Approve | Verify current draft/hash or find matching prior revision; freeze revision, mark draft approval, insert generation job, update latest revision and receipt |
| Commit stage | Fence job; register verified assets; attach checkpoint and stage/state change; update revision outcome when needed |
| Commit Ready | Fence claim; verify export assets; update job Ready + revision outcome + eligible latest-ready pointer together |
| Retry generation | CAS failed recoverable job/version; increase retry cycle; preserve checkpoints; update revision state; receipt |
| Save delivery | Verify Ready asset and pinned active connection/version; insert delivery and receipt |
| Modify delivery | CAS version plus permitted state/nonpublication condition; update fields; receipt |
| OAuth completion | Verify claimed attempt and pinned active connection; update/replace connection; mark attempt Complete |
| Disconnect | Invalidate connection/version and insert receipt; subsequent claims/publication guards reject it; pause pending deliveries asynchronously in bounded batches |

Connection checks and delivery creation/claim must not be vulnerable to write skew. In the transaction, conditionally touch a monotonic internal `guardVersion` on the connection matching active identity/version. Disconnect/replacement writes that same document. The conflict forces one transaction to retry and recheck. This guard is distinct from public identity version, so ordinary delivery creation does not invalidate all schedules.

Final publishing checks can reduce but cannot eliminate the race between a local disconnect and an already-issued external request. Preserve in-flight intent and reconcile; the UI must not promise it can cancel a post after claim.

When using revision outcome as a read projection, update it with job state in the same transaction. Checkpoints themselves are referenced from the job and are the restart authority. Project latest pointers are convenience projections; revision queries remain authoritative if reconciliation is required.

## 8. Lease protocol and recovery

### Claim and fence

1. Select an eligible Queued/Retry-wait job whose `nextAttemptAt` is due, using atomic `findOneAndUpdate` with a state/date predicate. For delivery use its relevant due/retry predicate.
2. Set Running (or delivery Preparing), a random lease token, worker ID and expiry; increment epoch and attempts. Server-evaluated time sets the lease deadline.
3. Before provider work, persist a stage attempt with job ID, epoch and input fingerprint. A crash between claim and attempt recording results in lease recovery, not an external side effect.
4. Heartbeats and commits require the same token/epoch/state and a lease that has not already expired. Stop work on failed renewal.
5. Commit checkpoints with that fenced job update in the same transaction. A checkpoint insert alone cannot advance the job.

A recovery sweep conditionally matches observed expired token/epoch/state; clear the claim and requeue private generation/planning from its last verified checkpoint. The next claim increments epoch. A stale worker may finish uploading its own attempt key but cannot commit it.

For delivery, recovery depends on phase. PREPARING without publish intent can resume preparation after checking existing container evidence. PUBLISHING with intent becomes CHECKING; never put it back into a blind publish queue. CHECKING also uses a lease and bounded `nextAttemptAt` polling. Unresolved outcomes go to Needs attention with no automated public retry.

Use checkpoint fingerprint equality, not only stage names, before reusing work. A verified audio/alignment pair is reusable; a partially written file is not. Exactly-once database outcomes do not mean exactly-once provider billing or publication.

## 9. Approval and idempotency race examples

**Two tabs approve draft 8:** both transactions target the same draft version and unique revision key. One wins; the other resolves the existing revision/hash and creates only its own receipt if it used another command key. One generation job exists. A different hash conflicts.

**A save races approval:** both conditionally write the current draft. If the save wins and advances version, old approval conflicts. If approval wins, the next edit creates version 9; revision 8 remains frozen.

**A planning result arrives after an edit:** the job completes with its candidate but fails the draft-version predicate. Mark Pending review; never overwrite the saved edit. Explicit application later uses a fresh expected version.

**An upload succeeds before a worker crashes:** the object is private. Its attempt ID/input hash/checksum allow adoption only if the current claimant verifies it. If it cannot be attributed and verified, retry from an earlier checkpoint and leave it for orphan cleanup.

**Cancel races a due delivery claim:** both CAS the same pending state/version. Exactly one wins locally. If claim won, API returns conflict; it does not pretend the public side effect was cancelled.

**Response lost after delivery creation:** retrying the same command key returns its persisted receipt/delivery. A new key represents a new explicit instruction and can create another delivery; the UI must preserve the key across retries and warn before intentionally publishing the same revision again.

## 10. R2 lifecycle and secret handling

```text
owners/{ownerId}/projects/{projectId}/revisions/{revisionId}/
  attempts/{attemptId}/narration.mp3
  attempts/{attemptId}/alignment.json
  attempts/{attemptId}/timeline.json
  attempts/{attemptId}/captions.srt
  attempts/{attemptId}/video.mp4

owners/{ownerId}/planning/{jobId}/attempts/{attemptId}/response.json
```

Store stable private object keys in MongoDB, never expiring signed URLs. Register metadata only after complete upload, explicit checksum/size verification and the appropriate fenced commit. Do not overwrite existing artifact bytes. Playback/download resolve a Ready asset to a fresh URL; Meta gets a separate delivery-specific URL.

An orphan cleanup tool may remove only objects older than a configured grace period that have no registered asset record and no active producing job/attempt. Set grace longer than bounded upload/render recovery windows; recheck immediately before deletion. Preserve all registered assets in V1, including reusable audio and old revision exports. No project deletion or automatic retention-policy engine is introduced here.

Credentials are encrypted before persistence; store key version for rotation, keep old decryption keys available through rotation, and never log plaintext or ciphertext bundles. Signed URLs and OAuth authorization URLs are not audit log fields. Logging uses IDs and categorized errors. Use separate credentials/buckets/databases for development and hosted internal release.

This design adds no custom backup subsystem. Select and test the managed database/storage recovery options when choosing hosting; a local renderer fixture does not demonstrate disaster recovery. Do not claim a recovery-point or recovery-time objective before that exercise.

## 11. Schema validation and migrations

Create collections, validators and unique indexes through versioned migrations before workers begin claiming. Validate existing records for duplicate keys before installing uniqueness; surface conflicts rather than deleting data automatically. Record migration checksum so changed historical migration files cannot be silently reapplied.

Use expand → backfill → switch readers/writers → contract for incompatible fields. Keep old schema readers, component registries and renderer builds for approved revisions that can still be retried. Do not rewrite approved narration or snapshot configuration to migrate an old revision; migrate an envelope or add a separately versioned derived manifest with provenance.

Database validation protects shapes/enums, but application validation enforces same-owner references, valid catalog actions, supported cue bindings and the 60–90-second export rule. Avoid a unique audio input hash: concurrent attempts may produce distinct valid files, and provenance should remain visible; select a compatible verified pair rather than collapsing records by force.

## 12. Verification before implementation is considered complete

- Replica-set integration tests for approval/save races, duplicate command keys, lost commit response and one-job-per-revision constraints.
- Verify partial active-connection uniqueness, including concurrent OAuth callbacks and replacement/disconnect races.
- Kill workers before/after external calls and uploads; old epochs cannot commit, and public intents recover to reconciliation.
- Confirm missing/unavailable media never returns a successful playback URL; Ready remains a recorded generation outcome while current availability is shown separately.
- Check tenant ownership across every repository join and asset reuse lookup, not only API route guards.
- Test UTC conversion, DST ambiguity, future-time checks and cancellation versus due claims using controllable clocks.
- Use representative collection sizes with `explain()` for dashboard pagination, job claiming, lease recovery and due-delivery scans.
- Verify no automatic expiry on revisions/deliveries/receipts and no cleanup of registered artifacts; expired OAuth attempts are rejected before TTL removal.
- Test migration compatibility with stored old snapshots and a pinned renderer build.

Implementation should start with shared contracts and repository transaction helpers, then indexes/validators and the approval/job path. These documents specify the target; no MongoDB records, R2 buckets or application endpoints have been created as part of writing them.
