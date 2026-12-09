# craft AI video — Product requirements

**Product name** craft AI video  
**Release** Internal V1 · **Status** Working specification · **Updated** 8 December 2026  
**Creator workflow** Idea → Review storyboard → Generate and review video → Publish

## 1. Product purpose and success

craft AI video is a studio where creators develop an idea, plan scenes, and produce a finished video. The studio can grow to support stories, product showcases, and other formats.

**First release.** A creator turns a chosen idea or a short topic they type or paste into a 60–90-second English explainer with AI narration, explanatory motion graphics, and synchronized captions. They approve the words and visuals together, preview the finished video on their laptop, then download it, publish to Instagram, or schedule it for later.

The creative problem is deciding what to say and what to show at the same moment. A voice-over about evaporation needs a visual that shows water leaving the surface. A sequence of attractive rain illustrations alone would leave the mechanism unexplained. The storyboard is where the creator can catch and correct that gap before rendering.

| Creator | Job to be done | Successful outcome |
| --- | --- | --- |
| Teacher or educator | Turn a lesson topic into one accurate, watchable explanation | Recognises the lesson in the script, checks the diagram, and downloads a video that plays in class |
| Student or independent creator | Find an engaging angle on a familiar subject | Selects a suggested question and produces a useful explanation without editing a timeline |
| Person creating for a business | Explain how something works for a general audience | Reviews the explanation and schedules the intended version to the correct Instagram account |

**Release outcome.** An approved internal user can complete all four workflow stages. Signing in to Instagram is required only for direct publishing and scheduling. Download is a complete outcome in its own right.

## 2. Decisions and implementation defaults

### 2.1 Product decisions

| Decision | Internal V1 |
| --- | --- |
| Experience | Private creation workspace with an idea board, projects, revisions, and delivery status |
| Inputs | A short typed or pasted topic, a saved idea, or a dashboard suggestion |
| Editorial control | Combined script and storyboard review. A creator may approve immediately or edit first. Explicit approval starts generation |
| AI and video tools | Gemini, ElevenLabs, Remotion, and Meta API |
| Finished output | One narrated, captioned portrait MP4 per successful revision |
| Delivery | Laptop preview, download, immediate Instagram publishing, and scheduled Instagram publishing |
| Release boundary | Internal access, free to creators. Public discovery, marketplace sales, collaboration, and additional social channels are outside V1 |

### 2.2 Implementation defaults

The following defaults complete the agreed scope without adding creator-facing complexity. Exact voice IDs and infrastructure limits are selected during implementation tests.

- English is the only V1 output language. Indian English is an accent choice, not a separate language or a Hindi/Hinglish mode.
- Offer two curated voice presets on the Idea screen, with a short sample and the last-used choice preselected. Do not require a separate onboarding step.
- Use one minimal visual style. Do not expose a style gallery, brand kit, or theme editor.
- Provide one private personal workspace and one Instagram connection per user, with one owner per project. A project can contain multiple immutable video revisions.
- Use Better Auth with email/password sign-in and an approved-email allowlist for the internal release. Provision access internally; do not build an organization/invitation management product. No shared login.
- Support vertical 9:16 output only, at 1080 × 1920 and initially 30 fps.
- Use Gemini 3.8 Flash (`gemini-3.8-flash`) and Eleven Multilingual v2 (`eleven_multilingual_v2`) as planning and narration baselines. Compare Gemini 4 Hydrogen (`gemini-4-hydrogen`) for structured storyboards and Eleven v4 (`eleven_v4`) for both Indian English voices. Verify account access, timestamp support, and sample quality before pinning deployment configuration.
- Keep model selection internal. Eleven v3 remains an optional voice evaluation candidate.
- Do not include background music in V1.
- Begin with eight reusable motion patterns: title/hook, labeled diagram, process flow, comparison, timeline, chart, step sequence, and takeaway.
- Keep ordinary project data and generated assets in MongoDB/R2. No backup project or retention-policy engine is required for internal V1.
- Keep simple operational limits, logs, and bounded retries. Do not build billing, credit accounting, a cost dashboard, or a metering subsystem.

## 3. Screens and functional requirements

| Screen | Creator actions | Required behaviour |
| --- | --- | --- |
| Sign in and dashboard | Sign in, start an idea, reopen a project | Show the owner's drafts, generation progress, ready revisions, and scheduled or failed deliveries. Refresh restores persisted state. Empty workspaces offer both starting paths |
| Idea | Enter or choose an idea, paste a short topic, request suggestions, save a topic, sample and choose a voice | Suggestions give a concrete angle and a short description. Keep the original topic and the chosen angle. Reject empty input with an inline prompt. Remember the last-used voice |
| Review storyboard | Read the complete script in scene order, inspect visual directions, edit narration and labels, approve | Each scene shows what is spoken, what changes on screen, and estimated timing. Save edits. Show save errors and block approval until the displayed draft is saved |
| Generation | See the current stage, leave and return, retry recoverable errors | Show meaningful stages such as narrating and rendering. Returning to the project restores the same job. Repeated approval of the same draft must resolve to the same generation request |
| Video review | Play, pause, seek, hear narration, read captions, choose a revision | Play the actual exported MP4. Display revision and measured duration. Editing starts a new draft from the chosen revision. Older videos remain playable |
| Delivery | Download, publish now, schedule, inspect status | Identify the selected revision and destination account. Publishing uses an explicit creator action. Show local date, time, and timezone when scheduling. Keep the project accessible after delivery |

**What approval means.** The approval action captures the exact saved scene order, narration, labels, motion directions, voice, and draft version. If two tabs disagree, show the newer saved version before accepting approval. After approval, the worker reads that snapshot. A later edit cannot change a running render, an existing MP4, or the revision attached to a scheduled post.

### 3.1 Dashboard idea categories

The dashboard offers topic categories under the V1 video format **Explainer**. Creators can browse, save a suggested question, start from it, or enter their own topic directly. Requesting more ideas in a selected category preserves that filter. A category guides suggestions and never blocks a custom topic.

| Category | Example idea |
| --- | --- |
| Everyday science | Why does a metal spoon feel colder than a wooden one? |
| Nature and environment | Where does a puddle go after the rain stops? |
| Technology | How does a QR code still scan when part of it is covered? |
| Design and engineering | Why are railway tracks laid on stones? |
| History and culture | Why do some Indian towns have stepwells? |
| Everyday maths | Why does a 20% rise followed by a 20% fall change the original price? |

**Acceptance.** Selecting Technology shows technology ideas. Saving one and reopening the dashboard restores the saved idea. Choosing it prefills the Idea screen, where the creator can edit it or select a voice. A creator pasting a topic can reach storyboard review without picking a category. Store the topic category separately from the video format so future formats can reuse these subjects.

## 4. Planning and editorial requirements

Gemini returns a structured plan with a working title, one learning objective, and ordered scenes. Each scene carries a stable ID, narration, motion pattern, visual description, on-screen labels, a cue for each important visual change, and estimated duration. The server validates this plan before exposing it for approval. Scene text is editable data. Rendering uses application-owned Remotion components.

Preserve any qualifiers supplied with the topic. When a title is ambiguous, offer a concrete angle in the storyboard and make its assumptions visible. With a broad idea, suggest a narrower question that fits the runtime. Avoid invented measurements or citations. A chart requires supplied or otherwise verified values and units. When numbers are unavailable, use a qualitative diagram. Internal quality review should include a subject reviewer for representative lessons.

**Worked storyboard.** For “Where does a puddle go after the rain stops?”, the learning objective is to explain how evaporation can shrink a puddle on sealed ground. The table shows scene intentions. The generated draft must contain the full spoken script for approval.

| Estimated time | What the viewer learns | What changes on screen |
| --- | --- | --- |
| 0–10 s | The puddle shrank after the rain stopped. Where did its water go? | An illustrated street shows a puddle beside a kerb. An outline marks the earlier water level |
| 10–28 s | Water molecules are moving, even while the puddle looks still | Zoom into the water surface. Label the liquid and the air; keep their boundary visible |
| 28–50 s | Some molecules leave the surface and enter the air as water vapour | Animate individual molecules crossing the boundary as the narrator describes evaporation |
| 50–65 s | Continued evaporation can leave less liquid in the puddle | Return to the wide view. Compare the smaller puddle with the original outline |
| 65–75 s | The evaporated water is now in the air | Recap the change from liquid to vapour in a single diagram |

## 5. Media production and quality

| Motion pattern | Use in an explanation |
| --- | --- |
| Title/hook | Introduce the observable question with one short line |
| Labeled diagram | Name parts while keeping each label attached to the correct feature |
| Process flow | Show how one event leads to another, in narration order |
| Comparison | Align two states or examples so the difference is visible |
| Timeline | Place events on a chronological axis with legible labels |
| Chart | Reveal the relevant values with units and a clear scale |
| Step sequence | Demonstrate an ordered procedure one action at a time |
| Takeaway | Return to the opening question and show its answer |

1. **Narrate the approved text.** Use one selected voice throughout. Preserve spoken names, quantities, and units across scenes. Derive caption timings from the generated audio alignment. Group words into readable phrases and respect natural pauses. [ElevenLabs speech timing](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps)
2. **Time the motion to the explanation.** Align each important visual event to its spoken cue. Keep persistent labels clear of captions and preserve their legibility on a phone. Use illustrations and the eight reusable patterns in one consistent style.
3. **Enforce duration on the finished file.** The valid interval includes 60.0 and 90.0 seconds. Use the measured narration length when setting scene boundaries. If the approved text cannot fit naturally, return to storyboard review with the affected scenes identified. Changes to narration require fresh approval.
4. **Validate the deliverable.** Confirm the MP4 decodes with video and audio, has the required dimensions and frame rate, includes synchronized captions, and plays to its end. Mark it ready only after validation and successful storage. Preview, download, and publishing all use that validated asset.

## 6. Instagram publishing and scheduling

The user connects one eligible Instagram professional account through Meta authorization. Show its handle beside both publishing actions. Keep download available if the account is personal, disconnected, or lacks permission. Store the post description separately from the subtitles burned into the video. [Meta content publishing guide](https://developers.facebook.com/documentation/instagram-platform/content-publishing)

**Publish now.** The creator reviews the revision, account, and editable post description. On confirmation, persist a delivery record, give Meta time-limited access to the finished video, prepare the Reel, check processing status, and request publication. Display Published only when Meta confirms the result. Store the returned media identifier and a post link when available.

**Schedule.** Accept a future local date and time, show the timezone, resolve it to a unique instant, and store that instant alongside the original timezone. The schedule pins the revision, destination account ID, and description. Allow the owner to reschedule or cancel before publishing begins. Editing the project or connecting a different account must never silently redirect a scheduled post.

**At the due time.** An available background worker claims the delivery, checks the connection again, and prepares the media for Meta. An open browser tab is unnecessary. A laptop-only worker can test the flow while awake. Unattended internal release requires a worker that remains available at scheduled times. If downtime causes a missed time, flag it for creator action and offer Publish now or Reschedule.

**Uncertain result.** If a network interruption follows a publish request, persist the attempt and reconcile with Meta before retrying. An unresolved result appears as Checking publication or Needs attention. Avoid sending a second publish request while the first may have succeeded.

## 7. Technical responsibilities and data ownership

| Component | Responsibility and boundary |
| --- | --- |
| Web application | Proposed Next.js and TypeScript interface. Owns forms, authenticated commands, laptop playback, and status display. Provider calls run server-side |
| Better Auth | Email/password sessions for internally provisioned, allowlisted accounts. Enforce ownership on every project, asset, revision, and delivery operation |
| Gemini | Topic suggestions, topic refinement, scene plans, and editorial revisions. Validate structured output against supported patterns before approval |
| ElevenLabs | English narration in the selected Indian English voice and audio alignment. Keep model and voice configuration with the revision |
| Remotion | Render approved scene components, illustrations, audio, and captions to the required MP4. Pin composition version per revision. [Remotion](https://www.remotion.dev/) |
| MongoDB | Store user-scoped projects, drafts, revision manifests, job state, Instagram connection metadata, and delivery records |
| Cloudflare R2 | Store illustrations, audio, caption timing files, and exported MP4s under revision-specific keys. Limit playback/download access to the owner and grant temporary fetch access for delivery |
| Background worker and Meta API | Run generation and due deliveries independently of the browser. Keep credentials server-side, limit concurrency, and persist stage results before advancing |

**Data relationships.** A workspace belongs to one user. Each project has one owner, an editable draft, and a revision history. Each approved revision has an immutable content snapshot, generation configuration, and references to completed assets. Job status can advance while its approved content stays fixed. A delivery references exactly one revision and Instagram account. Delivery history remains intact when a new revision is created.

**Local review.** The team can run the application and render worker on a laptop and review exports locally. MongoDB and R2 are the persistence targets for internal V1. During development, sample projects and local files can exercise rendering independently. A local render alone does not establish that connected publishing or scheduling works.

## 8. Failure handling and operational visibility

| Condition | Required behaviour | What the creator sees |
| --- | --- | --- |
| Planner returns incomplete scenes | Validate and retry within a configured limit. Preserve the original input | Planning failed with an action to try again |
| Narration or alignment is missing | Preserve the approved revision. Resume from the last valid stage | Narration needs attention; retry available |
| Render fails or upload is interrupted | Keep partial files private. Reuse valid inputs and publish the asset reference only after validation | Failed stage, saved storyboard, retry action |
| Worker restarts or two requests arrive together | Claim jobs atomically, recover abandoned work, and deduplicate the same approval or delivery request | One revision per approval and one delivery outcome per request |
| Permission expires before a scheduled post | Pause delivery and require reconnection to the intended account | Account and affected revision identified; reconnect and choose delivery time |
| Unauthorized user follows a project or asset link | Check ownership server-side before returning metadata, media access, or publishing actions | Access denied without revealing another user's project |

Bound input size, generation concurrency, provider timeouts, and retry counts. Select exact limits after representative laptop and worker tests. Log project, revision, job, stage, attempt, elapsed time, and a useful failure category. Keep passwords, access tokens, signed URLs, and raw creator input out of operational logs. A support operator should be able to locate a failed stage from the project and revision identifiers.

## 9. Acceptance and release tests

| Test | Pass condition |
| --- | --- |
| Access and isolation | Two approved users have separate credentials. An unapproved email cannot enter. Neither user can read or mutate the other's project, revision, assets, or Instagram connection |
| Both starting paths | A saved topic suggestion and a short pasted topic each produce an editable combined plan. Original input survives a reload |
| Voice selection | Both presets have playable samples. A returning user sees their last-used choice. Both exported test videos use English narration with the intended accent |
| Approval boundary | Drafting and previewing the plan create no audio or render job. Approval captures saved edits. Repeated clicks on the same approval produce one job |
| Educational accuracy | A reviewer can identify the learning objective, confirm the approved explanation answers the chosen question accurately, and point to the visual that explains the mechanism |
| Motion coverage | A fixture for each of the eight patterns renders legibly at the target resolution. Labels stay visible at the first, middle, and last frame of their cue |
| Caption and timing quality | A reviewer samples beginning, middle, and end. Phrases appear with their narration, including after pauses, and avoid obscuring the diagram. Captions remain present when the downloaded file plays offline |
| Output contract | The decoded file is 1080 × 1920 at 30 fps, lasts 60–90 seconds inclusive, and contains the selected narration. Out-of-range exports cannot reach Ready |
| Revision integrity | Approve revision A, schedule A, then edit and generate B. A still plays with its original narration and its scheduled delivery still references A |
| Download and direct publish | Download works with Instagram disconnected. An authorized test account receives the selected Reel once, and the dashboard displays the confirmed result |
| Schedule lifecycle | Verify future-time selection, timezone display, reschedule, cancellation, and a due post with the browser closed. A cancelled delivery never starts |
| Recovery | Simulate an interrupted render, expired connection, and uncertain publish response. A retry preserves approved content. An uncertain response cannot create a duplicate post |

## Implementation evidence and architecture

The [system design architecture](SYSTEM_DESIGN_ARCHITECTURE.md) specifies the implementation boundaries, contracts and release gates. The local React/Remotion sample demonstrated a roughly 19-second male video with synchronized narration, animation and captions; it does not satisfy the 60–90-second production duration requirement or establish Gemini, persistence or delivery readiness.

The creator approved the cream/teal palette, Georgia/Arial typography, motion and synchronization. Preserve the compact caption background, retain only the upper scene label, and omit the lower Observe/Zoom in badges and WATER / 01 decoration. Name and logo remain provisional.

The configured ElevenLabs library voices returned `paid_plan_required`. George and Alice were used as British English prototype fallbacks only. The intended Indian English production presets still require access and quality validation; do not silently substitute voices after approval.

## 10. Validation sequence and open implementation choices

**First, prove the educational video.** On a laptop, run the puddle example and a short topic supplied by a teacher through planning, approval, narration, captions, rendering, and download. Test both voices on Indian names, numerals, and scientific terms. Record any factual error, caption drift, or motion cue that makes the explanation harder to follow.

**Then, prove the private workspace.** Exercise allowlisted sign-in, concurrent edits, immutable revisions, persisted assets, worker recovery, and cross-account access checks. Measure time from approval to playable MP4 and the share of attempts that reach Ready. Use failures to identify the stage needing improvement.

**Finally, prove delivery.** Verify account access and required publishing permissions with an authorized Instagram test account. Complete immediate and scheduled publication and reconcile the dashboard with the actual Instagram result. Measure scheduled deliveries confirmed at the intended time and investigate every duplicate or missed post.

| Decision remaining | Evidence needed before pinning |
| --- | --- |
| Final voice IDs and provider configuration | Account access checks and side-by-side listening tests with both presets. Compare v2 and v4 on identical scripts with both voice presets. Compare both planners on the same topics for factual accuracy, usable motion cues, schema validity and time to the first editable plan. [Gemini models](https://ai.google.dev/gemini-api/docs/models) · [ElevenLabs models](https://elevenlabs.io/docs/overview/models) |
| Illustration sourcing | Test a small reusable illustration set against representative lessons. Select a source for additional scene artwork after checking accuracy, consistency, and reuse rights |
| Worker host and limits | Measure render time, memory, storage, provider responses, concurrency, and recovery. Verify the worker is available when a scheduled post becomes due |
| Release quality thresholds | Establish baselines from internal runs for completion rate, time to preview, caption sync, and scheduled delivery delay. Agree numeric thresholds before widening access |

The first release decision depends on whether an internal creator can reliably produce, understand, approve, and deliver the intended video.
