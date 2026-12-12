# craft AI video — Product Status

**Current stage:** Application scaffold implemented and verified in fixture mode.
**Next milestone:** Private sign-in and MongoDB-backed projects.
**Open dependencies:** Live Gemini/R2 checks and application integrations. MongoDB connection/read access is verified; screens are approved and George/Alice are approved and configured for current development.

## Product updates

### 2026-12-08 — Existing prototype progress recorded

- Built a local explainer-video prototype with animated visuals, ElevenLabs narration, synchronized captions, and male and female sample exports.
- Refined the male sample with a smaller caption background, removed the “WATER / 01” label, and removed duplicate instructional text. The user approved the revised motion, voice synchronization, typography, and colours. [Approved sample](prototype/output/puddle-male-v2.mp4).
- Recreated the male sample using React and Remotion, reusing the existing narration and alignment. The sample exports at 1080 × 1920 and 30 fps; prior TypeScript and full-video decode checks passed. [Remotion source](remotion-sample/src/Video.tsx) · [Video](remotion-sample/output/puddle-male-remotion.mp4).
- These are short local prototypes of about 19 seconds. Content remains hard-coded; Gemini planning and the full-length application generation flow are not implemented.

### 2026-12-08 — Product specifications and supporting screen designs

- Drafted the [product requirements](PRD.md), [system architecture](SYSTEM_DESIGN_ARCHITECTURE.md), [pipeline design](PIPELINE_TECHNICAL_DESIGN.md), [API design](API_DESIGN.md), and [database design](DATABASE_DESIGN.md).
- Adopted the user-selected Glacier dashboard direction and generated twelve supporting Stitch screens covering sign-in, projects, ideas, storyboard editing, generation, video review, publishing, scheduling, settings, and recovery states. Supporting screens await individual review. [Stitch project](https://stitch.withgoogle.com/projects/15661511104395924100).
- Screen designs and specifications are preparation work; the application scaffold and connected backend have not been implemented.

### 2026-12-08 — Updated voice availability checked

- Checked the configured Viraj male and Falguni female voices through short ElevenLabs API requests. Both returned `paid_plan_required`; neither request produced audio.
- Deferred voice replacement at the user’s request and left the configured voice IDs unchanged. George and Alice remain previously working prototype options.

### 2026-12-09 — Product completion tracking added

- Added a completion overview for existing deliverables and status tables for the 20 backlog tasks.
- Kept prototype completion separate from application implementation; screen review is In review and voice selection is Deferred.
- Checked that all existing backlog tasks and prior dated updates were preserved.

### 2026-12-09 — Pre-coding requirements clarified

- Aligned the architecture with the PRD/API: each approved revision produces one video with one selected voice; male and female are selectable presets.
- Expanded `.gitignore` to exclude local environment files, dependencies and generated build files while allowing safe environment examples.
- Recorded the readiness gates below and repaired backlog table formatting. Application implementation has not started.
- Verified Git ignore behavior for local environment files and example files; checked documentation links and table structure. Live provider access and deployment remain unverified.

### 2026-12-09 — Screens approved and narration fallbacks configured

- Recorded the user’s approval of the supporting screens; UI implementation remains pending.
- Generated short George (male) and Alice (female) samples successfully with the configured ElevenLabs key/model and selected these authorized British English fallbacks in `.env.local`. Samples are in `prototype/output/voice-access-check/`.
- Could not enumerate Indian English voices because the key lacks `voices_read`. ElevenLabs documents that Voice Library voices are unavailable through the free-tier API; no claim is made that every Indian English option was tested.
- Added blank server-only `MONGODB_URI` and `MONGODB_DATABASE` settings for local configuration. Gemini key/model settings already exist; Gemini access and MongoDB connectivity have not been tested.
- The scaffold must load root local environment settings explicitly for workers and select the database using `MONGODB_DATABASE`. No database or collection was created or modified.

### 2026-12-09 — MongoDB connection checked; database permissions blocked

- Found the user-provided URI and database name in local environment settings and reached the Atlas cluster with authenticated credentials.
- Read-only verification reached the collection metadata check, which Atlas rejected: the configured database user cannot perform `listCollections` on `craft_ai_video`. Database integration is not ready until its permissions are updated.
- No application data, collections or existing project configuration were changed. Grant the database user `readWrite` on `craft_ai_video`, then repeat verification; do not remove existing Make My Marriage permissions.

### 2026-12-09 — MongoDB permission recheck

- Retested the configured connection after the requested permission update. Atlas still rejects `listCollections` on `craft_ai_video`; database access remains blocked for the configured user.
- No data was changed. Verify the edited Atlas database user matches the URI and the database privilege is saved for the exact name `craft_ai_video`.

### 2026-12-09 — MongoDB connection and read access verified

- Successfully pinged the configured Atlas cluster and listed collections in the selected database after the permission update. The database currently has zero collections.
- Confirmed a transaction-capable topology. This was a read-only check; writes and transactions have not been exercised, and no collections or data were created.
- Cleared the database access blocker. Application database integration and migrations remain unimplemented.

### 2026-12-09 — Prototype audio generation review fixes

- Fixed `prototype/generate_audio.py` to reuse only nonempty audio with structurally usable alignment; missing, malformed or invalid alignment now triggers regeneration.
- Validated synthesis audio/base64 and alignment before saving; removed old alignment before replacing audio so interrupted writes do not leave a reusable mismatched pair. Failures now produce exit status 1, including when another voice succeeds.
- Added offline regression coverage in `prototype/test_generate_audio.py`: valid cache reuse, incomplete/empty/malformed cache regeneration, provider errors, invalid responses and network exceptions. All three test methods passed with `python3 -m unittest discover -s prototype -p 'test_generate_audio.py'`; no provider requests or credits used.
- Updated prototype instructions. Cache validation remains lightweight: audio decode and input fingerprints are not implemented in this prototype.

### 2026-12-09 — Narration selection returned to listening review

- User requested male/female listening samples before final selection. Offered the existing George and Alice narration samples; both previously generated successfully with the configured API key.
- Marked voice selection In review. Existing local fallback IDs remain unchanged; final product voice approval is pending. Reused audio without consuming additional credits.

### 2026-12-09 — Repository baseline and milestone publishing workflow

- Prepared the current specifications, product records, Python prototype, React/Remotion sample and small reference media for the initial `dev` branch commit in `shagunn12/craft-ai-video`.
- Added the standing milestone workflow to `AGENTS.md`: update product status, verify changes, commit and push to `dev`; never push directly to `main`. Report and remind the user if a push remains outstanding.
- Local environment secrets, dependencies and generated build directories remain excluded. Reference media is retained so existing sample links and reproduction inputs remain available.
- Publication is verified through the remote branch after pushing; this entry records the baseline preparation, not an advance claim of remote success.

### 2026-12-09 — Initial dev branch published

- Committed the reviewed baseline as `ecbda7b` and successfully pushed the new `dev` branch to `https://github.com/shagunn12/craft-ai-video`. Local `dev` tracks `origin/dev`; no push to `main` was performed.
- Python audio regression tests and Remotion TypeScript checking passed. Candidate files were checked for configured secret values and oversized files; Markdown’s intentional trailing-space line breaks were preserved.
- Initial HTTPS upload timed out without creating the remote branch. Retrying with buffered HTTP/1.1 succeeded; no force push was used.

### 2026-12-09 — Conversational narration auditions generated

- User rejected George/Alice as too synthetic. Generated Roger (male) and Sarah (female) auditions using a conversational script and stability 0.35; both synthesis requests succeeded with the current API key/model.
- Saved audio, script, voice IDs, generation settings and alignment in `prototype/output/voice-auditions/`. Checked nonempty audio files and returned alignment; naturalness remains subject to user listening review.
- Left configured voice IDs unchanged; no final voice choice approved. These samples consume generation credits.
- ElevenLabs now documents that default voices expire on 2026-12-31. These auditions are temporary candidates; verify an eligible replacement before production use. Source: https://elevenlabs.io/docs/help-center/product/voices/my-voices/what-are-default-voices

### 2026-12-09 — George and Alice approved for current development

- User chose to proceed with George (male) and Alice (female) for now. Roger/Sarah auditions remain reference samples, not selected voices.
- Verified that local voice IDs already match George and Alice; no credential or configuration changes were needed and no synthesis credits were consumed.
- Completed the current voice-selection task and retained a separate backlog item for replacing retiring default voices before 2026-12-31. Full-length output quality remains unverified.

### 2026-12-09 — Application scaffold implemented

- Added npm workspaces for Next.js web, generation worker, delivery worker and eight shared packages. Preserved existing standalone prototypes.
- Added explicit fixture mode, root environment loading, role-specific validation, server-only web configuration, liveness endpoints and fail-closed connected mode. Worker readiness returns 503 because job consumption is not implemented.
- Added a development preview page, pinned Node/npm/dependencies, root lockfile, environment example and local setup README. The approved dashboard and live adapters remain pending.
- Verified offline dependency installation, strict typechecking, lint, formatting, four offline tests, production build and all three localhost startup paths. No live provider calls or database writes performed.
- Updated milestone guidance: commit one coherent working increment, not each edit. ESLint 9 is pinned for the Next lint stack; npm reports it deprecated, so tooling upgrades should be checked with compatible plugins.

### 2026-12-09 — Stitch dashboard and navigation ready for review

- Inspected the current Stitch Top-Nav Editorial Canvas in Chrome, including the user’s full-colour thumbnail update. Replaced the scaffold landing preview with its dashboard hierarchy, glass navigation, composer, filters, idea cards, recent work and schedule strip.
- Added real navigation routes, voice sample playback, category filters, in-session bookmarks and topic handoff. Projects, scheduling, settings and storyboard generation destinations explicitly state their pending integration; displayed projects and schedules are demo content.
- Preserved current product scope: general explainers. Space/ocean specialization remains a separate future idea.
- User review is pending; this UI is not marked approved. Verified desktop browser rendering, loaded thumbnail assets, bookmark navigation and topic handoff. Added stable feature numbering to the status tables at the user’s request.

### 2026-12-09 — Topic validation and navigation focus corrected

- Reject whitespace-only topics before navigation with an inline accessible error and focus on the topic field; trim valid submissions.
- Queue topic focus in shared UI state and consume it when the dashboard mounts, so Use this idea works from Saved ideas and the dashboard itself.
- Verified in Chrome that spaces/newlines stay on Studio with an error, and Saved ideas → Use this idea focuses the populated textarea. Typecheck and lint passed. Changes remain part of the dashboard milestone awaiting UI approval.

### 2026-12-12 — Topic review fixes verified after interruption

- Completed the interrupted verification of whitespace-only topic rejection and destination-mount focus handling. Focus requests are consumed by the shared state owner rather than mutating a context-provided ref.
- Lint, workspace TypeScript checks, production build and diff whitespace checks now pass. The earlier browser checks verified whitespace rejection and populated textarea focus; the prior December 9 claim that lint passed was premature, before the context-ref lint correction.
- Dashboard milestone remains In review, with changes uncommitted pending the user’s UI approval. No additional provider requests or generation credits used.

### 2026-12-12 — Dashboard review snapshot prepared for publication

- User explicitly requested committing and pushing the pending dashboard implementation, numbered feature tracking and topic-validation/focus fixes to `dev`.
- This publication does not imply UI approval; the dashboard remains In review. Latest lint, typecheck and production build checks passed on December 12; the local preview server is running in fixture mode.

### 2026-12-12 — Voice preview stop control fixed

- Preview now toggles to Stop preview, stops playback immediately and resets to the beginning. Selecting another voice or leaving the dashboard pauses the previous audio.
- Natural completion and playback errors reset the control. Pending playback can be cancelled without displaying a false failure message.
- Lint and TypeScript checks passed. Browser retest was unavailable because the prior browser session binding expired; interactive confirmation remains pending. No provider calls or generation credits used.

### 2026-12-12 — Dashboard milestone approved

- User approved the implemented dashboard and authorized moving forward. Completed the dashboard/navigation UI milestone, including topic validation, destination focus and preview stop controls.
- Lint and TypeScript checks passed for the preview fix; earlier dashboard production build passed. Publishing this coherent update to dev under the agreed workflow.
- Next milestone is private sign-in and owner-scoped MongoDB-backed project persistence. Provider generation and publishing remain unimplemented.

### 2026-12-12 — Development owner and commit workflow selected

- User delegated the initial owner email choice. Selected `owner@example.com` as a development-only account identifier; no account or password has been provisioned and no email delivery is configured.
- Clarified future publishing: completed features and fixes are committed after approval; approval-only updates stay local until included with feature implementation.

### 2026-12-12 — Private sign-in and persistent projects implemented locally

- Provisioned development owner `owner@example.com`, enabled allowlist membership, private password credentials and one MongoDB workspace. Credentials stay in ignored `.local/owner-credentials.txt`; public signup is disabled and email delivery is not configured.
- Added protected studio routes, sign-in/out, transactional topic-and-voice project creation, project listing/detail and idempotent retries. Owner checks protect every project read/write; signed pagination cursors are owner-bound.
- Connected the web app to the configured craft database on the shared cluster; added repeatable index provisioning. Workers remain fixture-only. No AI-generation credits used.
- Live integration verification passed for unauthenticated access, blocked signup, sign-in/out, whitespace validation, origin rejection, persistence, retry conflicts and owner isolation. Disposable test records were removed. Production build, TypeScript, lint and formatting passed.
- User approved committing and publishing this feature milestone on 2026-12-12. Preferences editing, persistent saved ideas, full migrations and storyboard generation remain pending; existing dashboard suggestions are examples.

<!-- Existing progress above was recorded on 2026-12-08 from the conversation and available artifacts; this date does not assert that every implementation occurred that day. For future work, append a dated heading and concise bullets describing actual additions, improvements or fixes. Include relevant files and verification when useful. Keep planned work in the Backlog section below. Record completed work as dated updates above it; do not create a separate change log. -->

## Completion overview

| No. | Deliverable | Status | Scope / remaining work |
| --- | --- | --- | --- |
| F01 | Revised male video prototype | Completed | Local sample approved; about 19 seconds. |
| F02 | Prototype audio cache and failure handling | Completed | Offline regression checks passed; lightweight cache validation. |
| F03 | React/Remotion sample | Completed | Local fixture using existing narration; not the production pipeline. |
| F04 | Product and technical specifications | Drafted | PRD, architecture, pipeline, API and database documents available. |
| F05 | Supporting Stitch screens | Approved | User approved the screens on 2026-12-09; implementation remains pending. |

## Readiness before implementation

| Requirement | Status | Completion / next action |
| --- | --- | --- |
| V1 scope and output contract | Documented | Private workspace; explicit storyboard approval; one selected voice; English 60–90-second 1080 × 1920 video at 30 fps with captions. |
| Architecture, API and data contracts | Documented | Shared TypeScript application with separate workers; MongoDB state and private R2 media. Validate contracts during implementation. |
| First coding milestone | Defined | Scaffold web app, workers and shared packages; pin runtime/dependencies; add environment validation and documented install/start/typecheck/lint commands. Preserve prototypes. |
| Secret exclusion | Verified locally | Environment secrets ignored; safe example files may be tracked. Review staged content before the first commit. |
| Git baseline | Completed | Baseline commit ecbda7b published to origin/dev; main was not pushed. Milestone commits/pushes required. |
| Supporting screen approval | Approved | User approved the generated screens on 2026-12-09. |
| Narration voice eligibility | Approved for now | George (male) and Alice (female) selected by the user; prior API samples succeeded. Replacement required before default-voice retirement. |
| Service access | Partially verified | MongoDB reads, writes and transactional project creation verified; Gemini and R2 remain unverified. |
| Release validation | Pending | Full-length new-topic export, owner isolation and recovery checks are required before release. Verify Meta access and delivery separately before enabling publishing. |

Scaffold exit criteria: clean install, workspace imports, typecheck/lint and documented web/worker startup succeed. Fixture behavior must be labeled; no live integration is counted complete from a mock. Branding polish, hosting selection and Instagram setup can follow the initial scaffold.

## Backlog

Statuses: **Not started**, **In progress**, **In review**, **Blocked**, **Deferred**, **Completed**. Mark Completed only after implementation and verification; retain completed rows and record the outcome in Product updates.


### Next

| No. | Feature / task | Status | Notes |
| --- | --- | --- | --- |
| F06 | Create the application scaffold: web app, generation worker, delivery worker and shared packages. | Completed | Web and both workers start; shared packages resolve. |
| F07 | Set up TypeScript, quality checks, environment validation and local development instructions. | Completed | Typecheck, lint, formatting, offline tests and production build pass. |
| F08 | Review the supporting Stitch screens individually. | Completed | User approved the screens on 2026-12-09. |
| F09 | Implement the approved dashboard layout, navigation and shared UI components. | Completed | User approved dashboard on 2026-12-12; interactive preview implemented. Live integrations remain separate backlog tasks. |

### Core video workflow

| No. | Feature / task | Status | Notes |
| --- | --- | --- | --- |
| F10 | Add private sign-in, owner-scoped access and workspace preferences. | In progress | Sign-in and owner access verified, awaiting review; preferences editing pending. |
| F11 | Connect MongoDB and add database migrations. | In progress | Live transactional project writes and index provisioning verified; versioned migrations/validators pending. |
| F12 | Add project creation, project listing, saved ideas and topic suggestions. | In progress | Persistent creation/list/detail verified, awaiting review; saved ideas remain session-local and suggestions are examples. |
| F13 | Integrate Gemini for validated script and storyboard generation. | Not started | — |
| F14 | Add storyboard editing, scene previews and explicit approval before generation. | Not started | — |
| F15 | Select and verify eligible male and female narration voices. | Completed | User approved George/Alice for now; local IDs verified. Full-length quality checks remain part of release validation. |
| F16 | Replace retiring default voices. | Not started | Recheck access and approve replacements before 2026-12-31; preserve current development selection until then. |
| F17 | Generalize the Remotion prototype to render validated scene data and reusable animation components. | Not started | Existing local fixture is available as a starting point. |
| F18 | Generate narration, compile measured scene timing and synchronize compact captions. | Not started | — |
| F19 | Add durable generation jobs, progress reporting, retries and reusable audio artifacts. | Not started | — |
| F20 | Store exports privately in R2 and add authorized playback and downloads. | Not started | — |
| F21 | Verify a full 60–90-second video on a new topic without handwritten per-video code. | Not started | — |

### Publishing and release

| No. | Feature / task | Status | Notes |
| --- | --- | --- | --- |
| F22 | Connect Instagram accounts and support reconnection and disconnection. | Not started | — |
| F23 | Add explicit publishing confirmation, scheduling and timezone handling. | Not started | — |
| F24 | Add delivery status, cancellation, rescheduling and safe failure recovery. | Not started | — |
| F25 | Deploy the application and workers with a reproducible rendering environment. | Not started | — |
| F26 | Verify access isolation, generation recovery and immediate/scheduled publishing before release. | Not started | — |
