# craft AI video — System design architecture

**Date:** 8 December 2026  
**Scope:** Internal V1  
**Status:** Implementation design; only the local narration/rendering path has been demonstrated  
**Product contract:** [PRD](PRD.md)  
**Pipeline detail:** [Pipeline technical design](PIPELINE_TECHNICAL_DESIGN.md)  
**Implementation contracts:** [API design](API_DESIGN.md) · [Database design](DATABASE_DESIGN.md)  
**Visual reference:** [Approved male sample](prototype/output/puddle-male-v2.mp4) and [React/Remotion sample](remotion-sample/output/puddle-male-remotion.mp4)

## 1. Architecture decision

Build a modular TypeScript application with a Next.js web server and independently running background workers. Keep one repository, shared contracts, and one MongoDB database. Store media in private Cloudflare R2. Gemini proposes structured storyboards; the application validates them; ElevenLabs produces narration and alignment; application-owned React/Remotion components produce the video.

A video is compiled from an approved storyboard and measured speech timing. Gemini does not generate or execute React, JavaScript, HTML, or arbitrary SVG. The renderer accepts validated data and a versioned component catalog.

Use MongoDB-backed job polling for internal V1. Do not introduce Redis, Kafka, a workflow service, or independently deployed business microservices yet. Separate process roles provide isolation without multiplying data owners. Revisit the queue when measured claim contention or throughput warrants it.

### Product boundaries

- One private workspace per allowlisted user; one owner per project and one active Instagram connection per owner.
- Typed/pasted topics, saved ideas, and category suggestions lead to combined script/storyboard review.
- Explicit approval precedes synthesis and rendering. Edits after approval create a new draft version and eventually a new revision.
- Production videos: English, 60–90 seconds inclusive, portrait 1080 × 1920 at 30 fps, one selected voice per approved revision, chosen from male or female presets, burned-in captions, no music.
- Two curated voice presets; intended Indian English voices still need account access and quality validation.
- Download is a complete outcome. Instagram connection is optional until publishing or scheduling.
- Public discovery, payments, team collaboration, other social platforms, and a style gallery remain outside V1.

### What the samples actually establish

| Evidence | Demonstrated | Still required |
| --- | --- | --- |
| ElevenLabs `eleven_multilingual_v2` | Narration and character timestamps worked for George and Alice | Qualify the intended Indian English presets and production account |
| Configured library voices | Both synthesis requests returned `paid_plan_required` | Resolve provider access before exposing these as selectable production voices |
| Remotion 4.0.549 / React 19.3.1 | A React/SVG/HTML composition rendered 570 frames with existing male narration | A pinned Linux render image and representative 60–90-second workloads |
| Browser | Installed Chrome rendered successfully; bundled Headless Shell timed out on this Mac | Verify the browser in the deployment image; local fallback is not a production guarantee |
| Export | Approximately 19 seconds, 1080 × 1920, 30 fps, H.264/AAC; full decode passed | Production duration gate, colour-range checks, Instagram ingestion, full-length quality review |
| Design | Typography, palette, compact captions, single upper scene label approved by creator | Generalize layouts and validate all eight motion patterns |
| Planning / infrastructure | No Gemini planning, auth, database, R2, or Meta integration has been exercised | Implement and test each integration |

The existing sample is a renderer fixture, not a successful production-length revision. Keep test fixtures separate from production duration validation. Current Gemini model configuration is a candidate, not evidence of successful account access.

## 2. System context and trust boundaries

```mermaid
flowchart TB
    User[Creator in browser]
    subgraph App[Application boundary - shared TypeScript codebase]
        Web[Next.js API and React UI]
        Auth[Better Auth and allowlist]
        Planning[Planning worker]
        Generation[Generation supervisor]
        Render[Isolated Remotion render process]
        Delivery[Delivery worker and scheduler]
        Catalog[Versioned scene catalog and fonts]
    end
    DB[(MongoDB replica set)]
    R2[(Private Cloudflare R2)]
    Gemini[Gemini API]
    Eleven[ElevenLabs API]
    Meta[Instagram API]
    User -->|Session and commands| Web
    Web --> Auth
    Auth --> DB
    Web -->|Drafts, approvals, jobs, deliveries| DB
    Planning <-->|Claim and commit| DB
    Planning --> Gemini
    Planning --> Catalog
    Generation <-->|Claim and checkpoint| DB
    Generation --> Eleven
    Generation --> Render
    Catalog --> Render
    Render -->|Local export and validation result| Generation
    Generation -->|Verified media and manifests| R2
    Delivery <-->|Claim due instructions and record outcomes| DB
    Delivery --> Meta
    Delivery -->|Mint delivery-specific media URL| R2
    Meta -->|Fetch approved media over HTTPS| R2
    Web -->|Authorize owner and mint temporary URL| R2
    User -->|Play or download using temporary URL| R2
```

The browser receives no provider keys or bucket credentials. R2 objects remain private; temporary URLs are bearer access to a particular asset. The owner authorization happens before a URL is issued. Publishing exposes only the pinned export through a separate time-limited fetch URL.

### Responsibilities

| Module | Owns | Does not own |
| --- | --- | --- |
| Web/API | Session checks, input validation, drafts, approval commands, status reads, media access, delivery commands | Long-running generation or rendering in HTTP requests |
| Planning worker | Suggestions, structured plans, bounded repair attempts, renderer compatibility checks | Speech synthesis or approval |
| Generation supervisor | Narration, alignment normalization, timeline compilation, rendering supervision, validation and checkpoint commits | Changes to approved text or public publishing |
| Render process | Pure React composition for a frozen manifest | Database writes, provider keys, model calls, arbitrary external URLs |
| Delivery worker | Due-time polling, account checks, container preparation, publication and reconciliation | Selecting a newer revision or a different account on its own |
| Shared packages | Schemas, scene registry, adapters, timing rules, policy and error types | Process-global mutable job state |

## 3. Primary generation sequence

```mermaid
sequenceDiagram
    actor Creator
    participant API as Web API
    participant DB as MongoDB
    participant Plan as Planning worker
    participant G as Gemini
    participant Worker as Generation worker
    participant E as ElevenLabs
    participant R as Remotion process
    participant S as Private R2
    Creator->>API: Submit topic and chosen voice preset
    API->>DB: Save input and enqueue planning job
    API-->>Creator: 202 and planning job ID
    Plan->>DB: Claim job with lease
    Plan->>G: Request storyboard constrained to catalog
    G-->>Plan: Structured scene data
    Plan->>Plan: Validate schema, cues, visuals and references
    Plan->>DB: Save draft only if expected version still matches
    Creator->>API: Review/edit then approve expected draft version
    API->>DB: Transaction: freeze revision and enqueue generation
    API-->>Creator: Revision ID and queued status
    Worker->>DB: Claim job with lease token
    Worker->>E: Exact joined approved narration
    E-->>Worker: Audio and character alignment
    Worker->>S: Save verified audio and alignment checkpoint
    Worker->>DB: Commit checkpoint with current lease token
    Worker->>Worker: Resolve scene boundaries, captions and action cues
    Worker->>S: Persist resolved render manifest
    Worker->>R: Render pinned composition using local assets
    R-->>Worker: Exported MP4
    Worker->>Worker: Decode, duration and technical checks
    Worker->>S: Upload export and verify checksum/size
    Worker->>DB: Transaction: commit winning asset and READY
    Creator->>API: Poll revision and request playback
    API-->>Creator: Owner-authorized temporary playback URL
```

No transaction is held open across a model call, synthesis, render, or upload. Poll persisted status while work is active; refreshing the browser or losing a response does not cancel the job.

Planning also runs asynchronously: a generation request need not fit an HTTP timeout. If the creator edits while planning is in flight, the result cannot overwrite the new draft. Preserve it as a candidate for explicit application, or report a conflict with a retry action.

## 4. Storyboard-to-renderer contract

### Four distinct representations

| Representation | Produced by | Key property |
| --- | --- | --- |
| Planner candidate | Gemini adapter | Untrusted structured data; may fail validation |
| Saved storyboard | Application/editor | Editable, versioned, fully reviewable words and visuals |
| Approved snapshot | Approval transaction | Immutable content plus pinned configuration and asset/component versions |
| Render manifest | Timeline compiler | Measured timing, integer frames and resolved renderable props; no model interpretation remains |

Use shared Zod schemas for server-side validation and TypeScript inference. Export a provider-compatible JSON Schema for Gemini; enforce stricter cross-field and semantic rules after generation. Structured output supplies shape, not factual correctness. [Gemini structured outputs](https://ai.google.dev/gemini-api/docs/structured-output)

### Proposed saved scene example

This is one scene in a longer storyboard, not a complete 60–90-second plan. `estimatedDurationMs` is editorial guidance only.

```json
{
  "schemaVersion": "storyboard.v1",
  "sceneId": "surface-01",
  "narration": "Some water molecules leave the surface and enter the air.",
  "pattern": "labeled_diagram",
  "componentId": "water-surface.v1",
  "heading": "Small molecules. Constant motion.",
  "eyebrow": "Look a little closer",
  "visualDirection": "Keep the water-air boundary visible while molecules cross it.",
  "estimatedDurationMs": 6000,
  "props": {
    "liquidLabel": "LIQUID WATER",
    "gasLabel": "AIR",
    "moleculeCount": 28
  },
  "assetRefs": [],
  "cues": [
    {
      "cueId": "escape-01",
      "anchor": {"phrase": "leave the surface", "occurrence": 1},
      "action": "escape_molecules",
      "durationMs": 2400,
      "params": {"count": 6}
    }
  ]
}
```

The top-level storyboard contains `schemaVersion`, title, learning objective, original topic, chosen angle, assumptions, source references when supplied/verified, voice preset, and ordered scenes. Server-generated IDs and ownership are never taken from model output.

### Registry and visual coverage

A pattern is a layout family; a component is a specific supported explanation. `labeled_diagram` alone does not tell the renderer how to draw evaporation, a QR code, or a railway track.

Each catalog entry declares:

- Component ID/version, pattern family, supported concepts and intended use.
- Strict props schema, allowed asset IDs, label bounds, and supported action IDs/parameters.
- Named editable fields, text-fitting constraints and preview rendering behavior.
- A representative fixture and required semantic checks.

The initial eight families remain hook, labeled diagram, process flow, comparison, timeline, chart, step sequence, and takeaway. Build generic layout components plus tested domain components such as `water-surface.v1`. The planner sees only the available catalog. Unsupported visual mechanisms return to storyboard review with a clear explanation; do not silently substitute attractive but unrelated illustrations. Adding a new domain component is engineering/content work until a reliable asset-authoring path exists.

### Validation before approval

1. Verify strict schemas, unique scene/cue IDs, supported component versions and bounded input sizes.
2. Check that each action exists on its component and its props/parameters are valid.
3. Resolve each cue phrase **within its own scene**, using the specified one-based occurrence. Reject missing/ambiguous bindings; narration edits invalidate affected cues.
4. Resolve assets to approved immutable catalog references. Model-provided URLs, paths and executable markup are rejected.
5. Check label fit and diagram/caption separation with a static component preview; overflow needs an edit or a supported alternate layout.
6. Require supplied or verified chart values, units and source provenance. Use qualitative diagrams when numbers are unavailable.
7. Present the learning objective, assumptions, complete narration and visual directions to the creator. Automated validation cannot certify educational correctness.

Storyboard previews use representative component states, estimated timing and no new audio. They are clearly marked as previews; final timing comes after synthesis.

## 5. Timing compiler and render manifest

Join scenes with a fixed separator and save exact script bytes, scene character ranges, normalization version and text hash. Synthesize one continuous narration read for natural continuity. Map provider alignment back to scene ranges; never search the entire script for the first matching phrase, as the sample currently does.

Prefer the original-text alignment when complete. If normalization changes a numeral or abbreviation, construct an explicit original-to-spoken span map. Retain both texts and alignments. If that mapping cannot be established, stop with `NEEDS_REVIEW`; do not estimate timestamps for a critical cue.

Use one global audio clock. Persist integer microseconds for normalized alignment and derive frame boundaries once:

```text
startFrame = ceil(startUs * fps / 1_000_000)
endFrameExclusive = max(startFrame + 1, ceil(endUs * fps / 1_000_000))
localCueStartFrame = globalCueStartFrame - sceneStartFrame
```

For scenes, use the next scene's resolved start as the previous scene's exclusive end. The first scene starts at zero, covering leading silence; the final scene covers the export duration. Pauses remain on the current scene. Validate cue ends against scene ends; a supported hold/clamp policy must be explicit, otherwise request review.

A resolved scene within a manifest could look like this (illustrative timing):

```json
{
  "manifestVersion": "render.v1",
  "revisionId": "rev-example",
  "compositionVersion": "explainer.v1",
  "designVersion": "cream-teal.v1",
  "rendererBuildId": "immutable-build-id",
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "durationInFrames": 2250,
  "randomSeed": 42,
  "audioAssetId": "asset-audio",
  "scenes": [
    {
      "sceneId": "surface-01",
      "componentId": "water-surface.v1",
      "heading": "Small molecules. Constant motion.",
      "eyebrow": "Look a little closer",
      "startFrame": 840,
      "endFrameExclusive": 1020,
      "props": {"liquidLabel": "LIQUID WATER", "gasLabel": "AIR", "moleculeCount": 28},
      "actions": [{"id": "escape-01", "type": "escape_molecules", "localStartFrame": 66, "durationInFrames": 72, "params": {"count": 6}}]
    }
  ],
  "captionAssetId": "asset-captions",
  "assetMapVersion": "catalog.v1"
}
```

Only one scene is shown above; a complete manifest must cover frames `[0, durationInFrames)` contiguously. Asset IDs resolve server-side to verified local files for the render, not persistent signed URLs that can expire on retries.

**Captions:** Group aligned words into readable phrases, prefer punctuation/pauses, fit by measured font width, and limit to two lines. Preserve original spelling for display using the alignment mapping. Save start/end times and word highlights separately from layout. Use half-open time/frame intervals to avoid double highlights. Caption background sizes to the phrase plus padding; no full-width panel.

**Duration:** Target approximately 75 seconds during planning, but measure audio and the final container. Do not accelerate speech or change approved text to force a 60–90-second fit. An out-of-range revision becomes `NEEDS_REVIEW`; a rewritten draft needs approval again. A configurable, short visual tail is included in total duration, and both audio and video endings are checked for truncation.

## 6. Remotion composition and approved design

The production composition reads only the manifest, local assets and registered components. Render time is derived from `useCurrentFrame()` and `useVideoConfig()`. No `Date.now()`, unseeded randomness, CSS wall-clock animation, or live API calls may influence a frame. If using Remotion `Sequence`, remember `useCurrentFrame()` becomes sequence-local; captions retain the global clock.

| Token or rule | Approved baseline |
| --- | --- |
| Background | Warm cream `#F6F2E9` |
| Heading and caption panel | Dark teal `#183C42` |
| Water and outlines | `#75C9CD` and `#258B9D` |
| Accent / escaping molecules | `#D95635` |
| Active caption word | `#F0B96C` |
| Typography | Georgia Bold headings; Arial body/labels/captions |
| Scene labels | Keep the upper eyebrow; omit lower Observe/Zoom in badges |
| Decoration | Omit WATER / 01; leave current branding pending later design |
| Caption shape | Compact rounded background, short phrases, active-word highlight |
| Motion | Deterministic positional animation, eased changes, meaningful spoken cues |

Package fonts only after confirming redistribution rights, or approve licensed replacements before deployment. Do not rely on system fonts being identical on macOS and Linux. Await font loading before measuring or rendering text.

Bundle Remotion at build time and retain a versioned artifact for each composition release. Each revision pins the renderer build, browser/container image, font checksums, design version, component catalog and schema versions. Re-rendering a saved revision must not silently use new component code.

Preflight the render image with a known fixture. Stage permitted assets into a per-attempt working directory. Launch rendering in a supervised child process/container so browser/encoder crashes cannot block lease heartbeats. Cap memory, execution time and concurrency; clean only that attempt's temporary files after completion.

## 7. Persistence model

MongoDB stores application state; R2 stores media bytes. Use a transaction-capable replica set, including development when exercising approval atomicity. MongoDB supports atomic single-document operations and transactions across collections on replica sets/sharded clusters. [MongoDB transactions](https://www.mongodb.com/docs/manual/core/transactions/)

```mermaid
erDiagram
    USER ||--|| WORKSPACE : owns
    WORKSPACE ||--o{ IDEA : saves
    WORKSPACE ||--o{ PROJECT : contains
    PROJECT ||--|| DRAFT : edits
    PROJECT ||--o{ REVISION : freezes
    REVISION ||--|| GENERATION_JOB : generates
    REVISION }o--o{ ASSET : references
    USER ||--o{ CONNECTION : connects
    REVISION ||--o{ DELIVERY : delivers
    CONNECTION ||--o{ DELIVERY : targets
```

Connections retain history, with only one active per owner. Reused audio assets can be referenced by several revisions within the same owner's project; `producingRevisionId` records provenance, not exclusive ownership.

| Collection | Important fields and rules |
| --- | --- |
| Auth collections | Better Auth-managed users, accounts, sessions and verification data; keep their schema separate from application collections |
| `workspaces` | `ownerId`, preferences, last-used voice; unique owner |
| `ideas` | Owner/workspace, topic, category, source, saved time |
| `projects` | Owner/workspace, original input, format, category, latest draft/revision references |
| `drafts` | Project/owner, monotonically increasing version, content hash, storyboard, validation state; one current draft per project |
| `planning_jobs` | Owner/project, base draft version, request key/hash, input snapshot, candidate output, state, attempts, lease and error |
| `revisions` | Owner/project, source draft version, immutable snapshot/config hashes, mutable generation outcome and winning asset IDs |
| `generation_jobs` | Revision/owner, stage, state, eligibility time, lease epoch/token/expiry, attempts, checkpoint IDs, error category |
| `assets` | Owner/project, producing revision, role, R2 key, SHA-256, size, MIME type, input hash, verified status |
| `connections` | Owner, immutable provider account ID, handle, connection version, encrypted token reference, granted capabilities, active/revoked state |
| `deliveries` | Owner, revision, asset, connection/account IDs, connection version, description, UTC due time, IANA timezone, local input, state, request hash, lease, provider container/media IDs |

Use separate collections for revision history rather than an unbounded array inside a project. Store large raw provider responses and detailed alignment files privately in R2; keep compact validated manifests or references in MongoDB.

### Required indexes

- Unique `workspaces(ownerId)` and `drafts(projectId)`.
- Unique `revisions(projectId, sourceDraftVersion)` and `generation_jobs(revisionId)`.
- Unique `planning_jobs(ownerId, requestKey)` and `deliveries(ownerId, requestKey)`; compare payload hashes on replay.
- Partial unique `connections(ownerId)` where active is true.
- Queue scans: `(state, nextAttemptAt, createdAt)` and recovery index `(state, leaseExpiresAt)` for each job type; due-delivery index `(state, dueAtUtc)`.
- Owner lists: projects by `(ownerId, updatedAt)`, revisions by `(ownerId, projectId, createdAt)`, deliveries by `(ownerId, dueAtUtc)`.
- Unique asset object key; nonunique `(ownerId, projectId, role, inputHash, verified)` lookup for safe audio reuse.

Application queries still enforce ownership even when IDs are globally unique.

## 8. Commands and concurrency

Proposed HTTP surface; these routes are design contracts, not implemented endpoints.

| Operation | Request / response contract |
| --- | --- |
| `POST /api/planning-jobs` | Topic/saved idea, voice, optional project/base draft version, request key; returns `202` with job ID |
| `GET /api/jobs/:id` | Owner-scoped state, named stage, stage progress if known, actionable error |
| `GET /api/projects/:id` | Current saved draft, revision summaries and delivery statuses |
| `PATCH /api/projects/:id/draft` | `expectedVersion` plus editable fields; validated save returns new version; conflict is `409` |
| `POST /api/projects/:id/approve` | `expectedVersion` and displayed content hash; returns existing or new revision/job |
| `POST /api/revisions/:id/retry` | Retry a recoverable failed job for the same frozen input; no new approval or revision |
| `POST /api/projects/:id/draft-from-revision` | Source revision and expected current draft version; copy into a new editable draft version |
| `GET /api/revisions/:id/media` | Owner check and Ready check; returns refreshed temporary playback/download URL |
| `POST /api/deliveries` | Ready revision, destination connection/version, description, optional local schedule/timezone, request key |
| `PATCH /api/deliveries/:id` | Expected delivery version and reschedule/cancel action; conflict once worker has claimed |
| Instagram OAuth routes | Start and callback, session-bound state, server-side token exchange; no provider tokens to browser |

Polling every approximately two seconds while a job is active is a starting UI default, with backoff when backgrounded. Show named stages and actual render progress when available; do not invent a smooth percentage for provider calls.

### Approval transaction

1. Authenticate owner and confirm allowlist membership.
2. If a revision already exists for this project/version and has the same approved content hash, return it. A repeated click after later draft edits still returns that original revision.
3. Otherwise validate expected draft version/hash, saved state, voice availability and component/asset compatibility.
4. In one MongoDB transaction, conditionally update the draft approval marker, insert the immutable revision/config snapshot, and insert its queued generation job.
5. Resolve duplicate-key or uncertain commit outcomes by reading the unique revision/job, rather than creating new work.

Saving after approval increments the draft version; approval never mutates an older snapshot. Transaction retries must not call external APIs. Better Auth handles authentication; application approval transactions use the MongoDB driver directly. [Better Auth MongoDB adapter](https://better-auth.com/docs/adapters/mongo)

## 9. Jobs, checkpoints and failures

```mermaid
stateDiagram-v2
    [*] --> QUEUED
    QUEUED --> RUNNING: atomic claim
    RUNNING --> RETRY_WAIT: transient failure
    RETRY_WAIT --> RUNNING: due and claimed
    RUNNING --> NEEDS_REVIEW: content or timing cannot render
    RUNNING --> FAILED: permanent failure or retries exhausted
    FAILED --> QUEUED: explicit recoverable retry
    RUNNING --> READY: validated asset committed
    RUNNING --> QUEUED: expired lease recovered
    READY --> [*]
```

Generation stages: `NARRATING → ALIGNING → RENDERING → VALIDATING → UPLOADING → READY`. Re-entering a stage first checks for a compatible, verified checkpoint. Planning uses its own queued/running/retry/failed/complete states and never produces a Ready video.

Claim one eligible job with atomic `findOneAndUpdate`, set a new random claim token and increment its lease epoch. Each heartbeat, checkpoint write and state transition filters on job ID, current epoch/token, Running state and unexpired lease. On lease loss, stop the child render where possible and abandon commits. A recovery sweep only requeues expired Running jobs with a conditional update; the next claim gets a new epoch.

A starting configuration for measurement is a 120-second lease with a heartbeat every 20 seconds, one active render per worker, and a maximum of three automatic attempts for transient failures. These are tunable starting values, not measured service guarantees. Back off with jitter and honor provider rate-limit instructions. Provider deadlines and render timeouts must be chosen from full-length benchmarks.

The queue is **at least once**. Atomic commits and unique keys provide one winning revision asset, not exactly-once external execution. A lost response after synthesis can cause another billable synthesis attempt; record the ambiguity, use a known checkpoint/provider request lookup when supported, and bound retries. Never promise zero duplicate provider charges.

| Failure | Recovery |
| --- | --- |
| Invalid Gemini structure/cues | Bounded repair using validation errors, then preserve input and show planning failure |
| Planner finishes after draft changed | Save candidate without overwriting edits; require explicit application or retry |
| Paid voice unavailable / provider permission denied | Permanent configuration error; no silent production voice substitution |
| Synthesis succeeded but checkpoint not committed | Recover attributable stored audio/alignment if possible; otherwise bounded re-synthesis |
| Alignment mapping or duration invalid | `NEEDS_REVIEW`; preserve approved snapshot and measured evidence |
| Renderer/browser crashes | Retry from saved manifest/audio in a fresh child process |
| Upload succeeds but database commit fails | Verify attempt object and adopt only with matching hashes/current claim; otherwise leave private orphan |
| Old worker finishes after lease expiry | Its private attempt object cannot win the fenced database commit |
| R2/DB temporarily unavailable | Retain checkpoint; retry. Never show Ready without committed, verified media |

Audio reuse key: SHA-256 over exact joined text, separator/normalization version, resolved voice ID, model, synthesis settings and provider adapter version, scoped to the same owner/project. A visual-only revision can reuse verified audio and alignment while recompiling its own timeline. Changed words or voice force new synthesis.

## 10. Storage, access and validation

Object layout:

```text
owners/{ownerId}/projects/{projectId}/revisions/{revisionId}/
  attempts/{attemptId}/narration.mp3
  attempts/{attemptId}/alignment.json
  attempts/{attemptId}/timeline.json
  attempts/{attemptId}/captions.srt
  attempts/{attemptId}/video.mp4
```

Asset IDs point to immutable objects; do not use a mutable `latest.mp4` key. Store a SHA-256 explicitly rather than assuming an object ETag is a content hash. The worker uploads and verifies object size/checksum before committing asset references and Ready state transactionally.

Playback and download use fresh, short-lived signed GET URLs, with narrowly configured browser CORS and range-request verification for seeking. Signed URLs are transient transport, not persistent manifest data. Cloudflare R2 supports S3 presigning on its S3 API domain; custom-domain delivery is a separate choice. [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)

Final validation includes full decode, expected video/audio streams, 1080 × 1920, 30 fps, inclusive 60–90-second duration, no clipped ending, and no missing audio. Check audio levels and caption coverage; image snapshots and human review check diagram correctness and legibility. Target H.264/AAC with browser-compatible pixel format and explicitly tested colour metadata. The sample reports full-range `yuvj420p`; normalize/test production colour output rather than assuming that nominal encoder options establish it.

Issue playback URLs only after Ready. If a previously verified asset is missing or corrupt, report it as unavailable and trigger repair/operator action instead of returning a broken player as successful output. Use a small orphan/temp cleanup task with a grace period; never delete referenced winning assets. No separate retention-policy product is needed for V1.

## 11. Instagram publishing and scheduling

Delivery is a separate durable instruction: `(revisionId, assetId, accountId, connectionVersion, description, dueAtUtc)`. A new project revision cannot alter it. Pin the account identity, not only a mutable user preference.

Use Instagram Login for the proposed integration; confirm the Meta app setup, professional account eligibility and required permissions in the connected acceptance test. The provider adapter owns versioned endpoints and permissions. Meta documents media-container creation, processing-status checks and publication; the media must be fetchable by Meta during preparation. [Instagram publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing)

```mermaid
stateDiagram-v2
    [*] --> SCHEDULED
    [*] --> QUEUED: publish now
    SCHEDULED --> PREPARING: due and claimed
    QUEUED --> PREPARING: claimed
    SCHEDULED --> CANCELLED: owner cancels before claim
    QUEUED --> CANCELLED: owner cancels before claim
    PREPARING --> PUBLISHING: container ready and intent saved
    PUBLISHING --> PUBLISHED: provider confirms
    PUBLISHING --> CHECKING: response uncertain
    CHECKING --> PUBLISHED: provider evidence confirms
    CHECKING --> NEEDS_ATTENTION: outcome unresolved
    PREPARING --> NEEDS_ATTENTION: account or preparation failure
    SCHEDULED --> NEEDS_ATTENTION: missed delivery window
```

Store the user's local date/time plus IANA timezone and resolved UTC instant. Reject past times; clarify ambiguous/nonexistent DST times rather than guessing. Display the chosen timezone explicitly. An initial five-second due-job poll and a configurable lateness tolerance need acceptance testing. If beyond tolerance, mark missed and offer Publish now/Reschedule rather than posting unexpectedly late.

The worker checks the pinned account and connection version before preparing media and again before publishing. Token refresh for the same account need not change identity; replacing/revoking the connection does. Recheck access and require explicit action for affected schedules.

Create a fresh delivery-specific signed URL with enough validity for preparation and provider fetch retries, then persist the returned container ID and poll status. Persist publish intent **before** the public side effect. On a lost response or expired delivery lease, reconcile the saved container/returned media ID; do not blindly repeat a publish request. If the provider cannot establish the outcome, stop at Needs attention. Local idempotency does not guarantee external exactly-once publication.

Run delivery polling in its own process/capacity so rendering cannot block it. Create media containers near execution time rather than at schedule creation. Test signed-URL ingestion and expiry with the actual account before claiming scheduling works.

## 12. Security and provider configuration

- Better Auth email/password sessions plus server-side allowlist enforcement for both account creation and subsequent access. No shared internal login. Secure session cookies and mutation origin/CSRF controls apply.
- Every project, job, asset URL and delivery command checks owner relationships. Never trust an `ownerId` in a request or model response.
- Encrypt Instagram tokens at rest with a versioned encryption key kept outside MongoDB. Keep provider credentials in server/worker secrets; never in `NEXT_PUBLIC_*`, browser bundles, render props or logs.
- Treat creator input and model output as untrusted. Validate JSON, restrict lengths and component IDs, escape text, reject arbitrary asset URLs and executable markup, and isolate renderer network access to required local assets.
- Use operation IDs, stage, attempt, duration and categorized errors in logs. Exclude raw prompts, provider responses, signed URLs, tokens and keys.
- Rate-limit planning, approval and delivery commands; bound per-user queued work and global concurrency. These are operational controls, not a billing/credit product.

Provider readiness is recorded internally as capabilities, not inferred from the presence of an environment variable. The tested ElevenLabs key can synthesize but lacks `user_read` and `voices_read`; optional metadata checks must not block working synthesis. Still, voice entitlement needs a verified sample. Production must not silently replace the creator's approved voice with George or Alice.

Keep model IDs configurable and pin resolved IDs/settings into revisions. Existing planning-model candidates remain subject to account-access and structured-output tests. No infrastructure subscriptions or provider upgrades are authorized by this design document.

## 13. Deployment and package layout

```text
apps/
  web/                    Next.js UI, API, Better Auth
  worker/                 planning and generation supervisor entrypoints
  delivery-worker/        scheduler, Meta adapter orchestration
packages/
  contracts/              Zod schemas, JSON schemas, state/error types
  domain/                 approval, revision and delivery rules
  persistence/            Mongo repositories, indexes, transactions, leases
  providers/              Gemini, ElevenLabs, Meta and R2 adapters
  timeline/               text mapping, cue resolution, captions, frame compilation
  video/                  React/Remotion components, catalog, design tokens
  observability/          structured logs and health reporting
fixtures/                 approved samples and representative lesson manifests
```

This layout is now scaffolded (including a shared config package); domain services and live adapters remain pending. the existing `prototype/` and `remotion-sample/` remain reference projects until migration. Share domain functions and schemas instead of calling HTTP endpoints from workers.

| Environment | Deployment |
| --- | --- |
| Local renderer development | Remotion Studio, local fixtures and audio; no live API calls for visual edits |
| Connected development | Web + workers, transaction-capable MongoDB, private R2 dev bucket, test provider credentials |
| Internal hosted V1 | Web service, always-available planning/generation supervisor with render child, separate delivery worker, MongoDB replica set and private R2 |

Choose the host after measuring full-length render CPU, memory, temporary disk and concurrency. A web serverless deployment may host HTTP routes, but a render is not held inside an HTTP invocation. No exact VM size, cost or throughput claim is justified by the short fixture. Use one render slot initially, then scale worker replicas with the same lease protocol.

Pin dependency lockfiles, a tested Node runtime, fonts, browser and container image. Fail deployment preflight if a golden fixture cannot render. Preserve old renderer builds for revisions that still need retries. On shutdown stop claiming, keep heartbeats while draining within a bounded grace period, then let unfinished leases expire safely.

## 14. Observability and acceptance gates

Track queue age, stage latency, worker heartbeat age, retry count, error category, render memory/disk peaks, provider latency, output validation failures and schedule delay. Correlate owner-safe project/revision/job/delivery IDs. Health endpoints distinguish an alive process from a worker unable to reach its database or render browser.

| Gate | Required evidence |
| --- | --- |
| Contract | Every catalog component has valid/invalid fixtures; unknown props/actions, missing/repeated anchors and overflow fail before approval |
| Planning | Gemini produces valid editable scenes for multiple subjects; unsupported topics fail honestly; no fabricated chart data |
| Narration and timing | Both intended voices tested with names, numerals and pauses; alignment mapping, repeat phrases and scene boundaries checked |
| Production export | Full 60- and 90-second boundary cases accepted; one-frame out-of-range rejected; missing/corrupt audio/video rejected; caption/diagram review on a phone-sized view |
| Persistence | Lost approval response, concurrent tabs, transaction retry and lease expiry yield one revision and one committed winning asset |
| Recovery | Kill browser, interrupt upload, restart worker, then recover from compatible checkpoints without editing the snapshot |
| Access | Two owners cannot read/mutate each other's resources or obtain each other's signed media URLs |
| Delivery | Actual authorized test account receives immediate and scheduled posts; cancellation, revoked access, connection changes, missed windows and uncertain outcomes exercised |
| Deployment | Pinned runtime renders fixture on the actual host; closing the browser does not interrupt generation or scheduling |

Set performance and availability targets after these measurements. The current sample establishes visual direction and a viable local rendering mechanism, not production latency, capacity or scheduling reliability.

## 15. Build sequence and unresolved decisions

| Step | Concrete deliverable | Exit condition |
| --- | --- | --- |
| 1. Generalize the renderer | Replace hard-coded sample content with shared storyboard/manifest contracts and catalog entries | Existing sample plus a different lesson render from data |
| 2. Connect Gemini | Structured planning adapter, validator, editor preview and bounded repair | Reviewed storyboard on a new topic is renderable without handwritten per-video code |
| 3. Complete a full-length local flow | Approved storyboard → ElevenLabs → timeline → Remotion → validated MP4 | 60–90-second export with verified narration/caption/motion sync |
| 4. Persist and isolate | Auth, Mongo jobs/revisions, R2 checkpoints, API polling | Reload/restart/concurrent-approval and owner-isolation tests pass |
| 5. Add delivery | OAuth, publish now, durable schedule and reconciliation | Real account and unattended scheduling tests pass |
| 6. Host and qualify | Pinned render image, metrics, operational limits and representative lessons | Internal launch gates above pass |

There is no product question blocking implementation of the contracts. These decisions remain explicitly open:

- **Voice entitlement:** choose eligible Indian English presets and the provider account/plan after listening and access tests; no upgrade is assumed.
- **Planner configuration:** verify the configured Gemini candidate and benchmark against alternatives before deployment pinning.
- **Visual coverage:** qualify components/illustrations for representative categories; expand the catalog when a requested mechanism is unsupported.
- **Fonts:** secure distributable fonts or review a close licensed substitute for the deployment image.
- **Hosting:** choose worker host, concurrency, timeouts and schedule tolerance from measured full-length workloads.
- **Brand:** keep current name/logo until the creator revisits them.

The next implementation unit is the shared storyboard and render-manifest contract, followed by a second topic through the same Remotion catalog. It directly tests whether the approved sample can become a repeatable product.
