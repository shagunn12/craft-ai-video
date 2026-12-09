# craft AI video — Pipeline technical design

**Release** Internal V1  
**Status** Proposed implementation design · updated 8 December 2026  
**Product requirements** [PRD.md](PRD.md)  
**System architecture** [SYSTEM_DESIGN_ARCHITECTURE.md](SYSTEM_DESIGN_ARCHITECTURE.md) — canonical implementation decisions, contracts, deployment and validation gates. This document remains the detailed pipeline walkthrough.

## 1. Scope and invariants

The pipeline starts with a chosen idea or a short typed or pasted topic. It ends with a playable 60–90-second MP4 and, if the creator requests delivery, a confirmed Instagram post or an actionable delivery status. The first format is an English explainer with an Indian English voice. The creator reviews the combined script and storyboard on a laptop.

Three identifiers follow the content through the system:

- **Draft version** identifies the saved storyboard the creator is looking at. Approval requires an exact version match.
- **Revision ID** identifies the frozen content and generation configuration. One approval can produce at most one ready video. The approved words, order, voice, labels, and visual instructions remain recoverable.
- **Delivery ID** identifies one instruction to publish a particular ready revision to a particular account. A project can acquire a newer revision while an earlier one is waiting to publish.

## 2. Architecture and execution

```mermaid
flowchart LR
    UI[Creator browser] --> API[Web app and Better Auth]
    API --> DB[(MongoDB)]
    DB -->|Planning jobs| P[Planning worker]
    P --> G[Gemini planner]
    P -->|Version-checked draft result| DB
    API -->|Owner playback or download| R2[(Private R2 assets)]
    DB -->|Approved generation| W[Generation worker]
    DB -->|Due delivery| D[Delivery worker]
    W --> E[ElevenLabs narration and alignment]
    W --> R[Remotion renderer]
    W -->|Checkpoints and status| DB
    W -->|Media assets| R2
    D -->|Delivery request| M[Meta API]
    D -->|Delivery checkpoints| DB
    M -->|Time-limited media fetch| R2
```

**Web app.** A proposed Next.js/TypeScript server verifies the Better Auth session, allowlist membership, and resource owner on every command. It handles commands for topic suggestions, draft generation, saves, approvals, and delivery. Planning calls run in a durable planning worker and return a job ID immediately; a late planning result cannot overwrite a newer draft. The browser can poll persisted status and resume a project after refresh. Provider tokens and storage credentials stay on the server.

**Workers.** Use shared TypeScript modules with independently running planning/generation and delivery process roles. Claim work from MongoDB with leases. Run Remotion in a supervised child process so a long render cannot prevent heartbeats; give delivery polling its own process/capacity so it cannot wait behind rendering. The worker can run alongside the web app on a laptop for development. Unattended scheduling requires an available worker host and network access at publication time.

**Storage.** MongoDB holds content, ownership, state, leases, and asset references. R2 holds private bytes. For the first local rendering experiment, use a fixture manifest and local media files with the same input/output contracts. Connected acceptance tests exercise MongoDB, R2, and a real authorized test account.

## 3. A scene traced from approval to frame 906

In the puddle lesson, the creator wants a diagram to show molecules crossing the waterline precisely when the voice says “leave the surface.” The following abbreviated scene is part of a longer approved revision. Identifiers and measured times are illustrative fixtures.

```json
{
  "sceneId": "surface",
  "narration": "Some water molecules leave the surface.",
  "pattern": "labeled_diagram",
  "visualDirection": "Show individual molecules passing from liquid water into the air.",
  "assetRef": "puddle-cross-section-v1",
  "labels": ["Liquid water", "Air"],
  "cues": [
    {
      "phrase": "leave the surface",
      "occurrence": 1,
      "action": "cross_waterline"
    }
  ],
  "estimatedSeconds": 4
}
```

1. **Draft.** Gemini proposes a labeled diagram and cue. The planner adapter resolves the illustration and verifies the action exists in the selected component. The editor displays the words and visual change together. If an edit removes the anchor phrase, the editor identifies the broken cue before approval.
2. **Approval.** Store the ordered scenes, exact narration, selected voice, and pinned asset references in the revision. Join scene scripts using a known separator and retain each scene's character range in the resulting narration request.
3. **Timing.** In this example the provider alignment places “Some” at 28.00 s and “leave” at 30.20 s on the **whole-video audio clock**. Resolve the cue using its occurrence within the scene. Persist the word span and measured time, independently of the four-second estimate.
4. **Rendering.** At 30 fps, frame 840 starts the scene and frame 906 starts the crossing animation. A scene-local Remotion component receives frame 66 for that action. Caption phrases use the same alignment. The worker writes the resolved timing manifest before rendering so a retry uses the same frame positions.

| Example render input          | Value                       |
| ----------------------------- | --------------------------- |
| Scene and composition version | surface, labeled_diagram.v1 |
| Absolute scene start frame    | 840                         |
| Local action and start frame  | cross_waterline, 66         |
| Caption text at the cue       | leave the surface.          |
| Absolute caption start        | 30,200 ms                   |

The full render manifest also includes exclusive end frames, caption end times, canvas dimensions, frame rate, ordered scene props, and audio and illustration references. Store integer time units and convert absolute timestamps to frames once. Use half-open frame ranges and derive adjacent scene boundaries from the same boundary value to avoid accumulated rounding gaps.

## 4. Contracts, persistence, and commands

| Record               | Required fields                                                                                                                                                            | Consistency rule                                                                                      |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Project and draft    | Owner ID, project ID, source input, selected topic, optional topic category, video format, draft version, schema version, voice preset, ordered scenes, learning objective | Save with expected draft version. Conflicts return the current saved version for review               |
| Approved revision    | Project and owner IDs, source draft version, immutable storyboard, selected voice ID, model IDs and settings, composition and asset versions                               | Unique project ID plus draft version. Record approval and queue generation together                   |
| Generation job       | Revision ID, state, current stage, attempts, next eligible time, lease owner, lease expiry, claim token, checkpoint references, failure category                           | Unique revision ID. Only the current claim can advance work                                           |
| Asset manifest       | Owner and revision IDs, role, private object key, byte length, checksum, media type, producing stage, input fingerprint                                                    | Commit a reference after a complete upload and validation. The ready revision points to one final MP4 |
| Instagram connection | Owner ID, provider account ID, display handle, protected token reference, authorization state                                                                              | One active connection per owner. A replaced connection cannot redirect a pending delivery             |
| Delivery             | Delivery ID, owner ID, revision ID, account ID, post description, requested local time, timezone, UTC instant, state, attempt and provider identifiers                     | Unique owner plus request key. Resolve publication only against the pinned account and revision       |

**Save and approve.** The approval command carries project ID and expected version. In one MongoDB transaction, conditionally mark that exact draft version approved, insert the revision, and enqueue its job. This requires a transaction-capable MongoDB deployment. On replay, return the already-created revision for that version. On a stale unapproved request, return a version conflict. Edits after approval advance the draft version.

**Command surface.** Planning returns an editable draft. Save returns the new version. Approval returns a revision ID and generation status. The status read supplies the current stage, actionable error, or ready asset. A separate delivery command accepts the revision, destination, post description, optional schedule, and client request key. A reused request key with a different payload is a conflict. Resolve ownership from the session and verify all referenced records before acting.

**Objects and secrets.** A proposed private key layout is `owners/{ownerId}/revisions/{revisionId}/{stage}/{attemptId}/{file}`. Attempt-specific keys prevent an expired worker from overwriting the winning output. Scope playback/download URLs to the verified owner request. Mint a separate expiring media URL for Meta when the delivery runs. Keep tokens, signed URLs, and raw creator input out of operational logs.

## 5. Planning and generation stages

| Stage               | Input → output                                                                        | Validation and recovery                                                                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Plan                | Saved input and voice preset → structured storyboard with stable scene IDs            | Benchmark Gemini 4 Hydrogen against the Gemini 3.8 Flash baseline and pin the chosen model in configuration. Validate the plan schema, motion-pattern enum, cue anchors, chart values and units, and supported visual props. Retain the original topic if planning fails |
| Resolve visuals     | Scene descriptions and chosen pattern → approved asset references and component props | Start with versioned illustrations and application-owned components. Resolve referenced artwork before approval. If a scene lacks a usable visual, return it for editing                                                                                                 |
| Narrate             | Approved joined script, voice ID and settings → audio and character alignment         | Use Eleven Multilingual v2 (`eleven_multilingual_v2`) with one selected Indian English voice. Check nonempty audio, monotonic alignment and text coverage. Compare Eleven v4 against this baseline before pinning deployment settings                                    |
| Build timeline      | Measured audio, alignment, scene ranges and cues → frame and caption manifest         | Resolve normalized speech such as numbers to the corresponding approved text spans. Use original alignment where available. Flag unresolvable anchors for review. Preserve pauses in scene timing                                                                        |
| Render              | Frozen assets and timeline → portrait MP4 with burned-in captions                     | Render with Remotion at 1080 × 1920 and 30 fps with narration only. Validate inputs before allocating a render slot. Retry from the committed timeline                                                                                                                   |
| Validate and commit | Completed export → ready asset reference and measured duration                        | Decode the output, check both tracks, dimensions, frame rate and duration inclusive of 60–90 seconds. Upload privately, verify size/checksum, and atomically commit the winning asset and Ready status                                                                   |

The eight V1 patterns are title/hook, labeled diagram, process flow, comparison, timeline, chart, step sequence, and takeaway. Each has a versioned input schema and a fixture. The pattern specifies supported visual actions and text regions. Gemini supplies data for those actions. Captions are grouped into readable phrases and laid out clear of diagram labels in the single V1 style.

**Duration correction.** Use measured audio and composition length, including pauses, to test fit. If the approved narration cannot fit naturally, persist the measured overrun or shortfall and return the affected scenes for review. A rewritten line requires a fresh approval. The original revision retains its outcome.

**Audio reuse.** Generate one narration read per approved script. For a visual-only change within the same owner's project, reuse a completed audio/alignment pair when exact script bytes, separators, model, resolved voice and synthesis settings match. Recompute scene boundaries and cues for the new revision. A partial or unvalidated audio pair is ineligible.

## 6. Job states and failure recovery

**Generation states.** Approval creates Queued. A claim moves the job to Running with a named stage. Success advances the stage or commits Ready. A transient failure moves it to Retry waiting with a next-attempt time. Invalid approved content moves it to Needs storyboard review. Exhausted retries or an unavailable configured provider move it to Failed with a recovery action. Ready is terminal for the revision.

Claim jobs with an atomic conditional update. Renew a time-limited lease during long work. Check the claim token when committing each checkpoint, including Ready. On lease expiry, another worker resumes from the latest verified checkpoint. An old worker can finish writing its own private attempt object but cannot commit its reference. Use bounded backoff for transient provider failures. Configure limits after measuring actual runtimes and provider behaviour.

| Failure point                       | Durable evidence                                        | Recovery                                                                                                                            |
| ----------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Client loses approval response      | Unique approved version and job                         | Repeat approval and return the existing revision                                                                                    |
| Worker stops after speech synthesis | Audio/alignment checkpoint if committed                 | Reuse the validated pair, otherwise retry synthesis within the attempt limit                                                        |
| Upload succeeds before worker stops | Private attempt object, possibly no committed reference | Verify and adopt only an object attributable to this job and inputs, or rerender/reupload. Keep incomplete attempts out of playback |
| Render passes but duration fails    | Measured duration and revision snapshot                 | Show a storyboard correction. Keep earlier ready revisions available                                                                |
| Provider permissions expire         | Stage, account ID and categorized failure               | Prompt reconnection or operator action; preserve the ready MP4                                                                      |

Track stage latency, queue age, retries, failure category and scheduled delivery delay using project, revision, job and delivery IDs. Keep resource caps and operator controls internal.

## 7. Review, download, and Instagram delivery

Preview plays the validated stored MP4, including the burned-in captions. Download returns that same asset. Instagram delivery starts only from a ready revision and an explicit owner action.

| Delivery state               | Transition                                                                                                                                                                                                |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scheduled or queued          | Persist the pinned revision, destination, description and requested time. Publish now is immediately eligible. Resolve ambiguous local times with the creator before saving                               |
| Preparing                    | Atomically claim a due record. Recheck ownership, permission and destination account. Create the media container using a fresh fetch URL and persist its identifier. Poll processing with bounded retries |
| Publishing                   | Persist the intent and prepared container ID **before** issuing the publish request. A repeated worker claim at this stage enters reconciliation                                                          |
| Checking publication         | Inspect provider evidence for the saved container or returned media ID. If the result remains ambiguous, show Needs attention and retain the attempt for operator review                                  |
| Published                    | Store confirmed provider media ID and the link when available. The dashboard shows the confirmed result                                                                                                   |
| Cancelled or needs attention | Cancellation is final before claiming. Missed delivery windows, revoked access, or exhausted attempts retain the revision and reason for creator action                                                   |

**Races.** Cancel and reschedule use a conditional update against the pending record version. If the worker won the claim, return the current state. If an account changes after scheduling, pause that delivery. On timeouts after a publish request, never blindly repeat it. If the provider cannot establish whether it succeeded, leave the result unresolved. A private render can be retried much more freely than a public post.

**Missed schedules.** Evaluate due times in UTC while displaying the saved timezone and destination to the creator. Distinguish normal polling delay from a missed window using a configurable tolerance. After a missed window, the owner chooses Publish now or Reschedule. Browser closure has no effect on a hosted worker. [Meta content publishing guide](https://developers.facebook.com/documentation/instagram-platform/content-publishing)

## 8. Verification and decisions before deployment

| Test                          | Evidence required                                                                                                                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Local golden scene            | Use the fixture above to check the crossing event at global frame 906, caption placement and scene-local frame 66. Repeat with a different lesson to exercise a second pattern                                                       |
| Planner and editor            | Validate fixtures for all eight patterns. Remove an anchor, repeat a phrase, and change a numeric label. Broken or ambiguous bindings are caught before approval                                                                     |
| Voice and alignment           | Test both curated presets on identical text containing an Indian name, numeral, unit, and pause. Listen to the full read and inspect cues near the beginning, middle, and end                                                        |
| Output boundaries             | Accept validated 60.0- and 90.0-second files. Reject one-frame under/over cases, missing audio, invalid dimensions, truncated media, and captions obscuring essential labels. Check caption legibility visually                      |
| Concurrency and recovery      | Race approvals from two tabs, repeat identical commands, expire a worker lease, and interrupt an upload. Verify one committed result, durable status and preserved edits                                                             |
| Revision and access isolation | Schedule A, render B, and confirm A still plays and publishes. Verify a second user cannot access either revision or obtain an asset URL                                                                                             |
| Delivery                      | Use an authorized test account for immediate posting and a due post with the browser closed. Exercise reschedule, cancellation, account replacement, downtime and ambiguous publication responses. Check the actual Instagram result |

**Decisions still requiring experiments.** Confirm account access to the specified models, select two voice IDs, evaluate illustration coverage and reuse rights, and choose the worker host. Benchmark render time, memory, queue delay, retries and provider timeouts on representative 60–90-second projects. Use those measurements to set concurrency, lease duration, retry limits, scheduling tolerance, and launch thresholds.

**Implementation order.** First exercise a saved storyboard, voice alignment, timeline and local export. Then connect live planning, approval, private storage and recovery. Finally test delivery with an eligible account and a worker that remains available independently of the laptop. Release evidence consists of playable outputs, persisted state transitions, and confirmed delivery results from those tests.
