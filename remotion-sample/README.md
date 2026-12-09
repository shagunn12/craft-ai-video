# Approved puddle sample — Remotion

A React/Remotion implementation of the approved male prototype. This is an actual frame-by-frame Remotion composition, not the earlier Python video embedded in a React player.

## Run

```sh
npm ci
npm run typecheck
npm run studio
npm run render
```

Run these commands in `remotion-sample`. Rendering creates `output/puddle-male-remotion.mp4` and four inspection stills. The renderer uses installed Google Chrome on this Mac, or `REMOTION_BROWSER_EXECUTABLE` when set; otherwise Remotion downloads Chrome Headless Shell if needed. The bundled Chrome Headless Shell timed out on this machine, while installed Chrome rendered successfully. Fonts currently depend on the local macOS Arial and Georgia installations; package licensed fonts before deploying to another host.

## Structure

- `src/index.tsx`: registers the 1080 × 1920, 30 fps composition.
- `src/timeline.ts`: builds word-level captions, scene boundaries, and animation cues from the saved ElevenLabs character alignment.
- `src/Scenes.tsx`: reusable React/SVG drawing components and deterministic, time-driven motion.
- `src/Video.tsx`: composition layout, compact caption background, active-word highlighting, and the narration audio track.
- `render.mjs`: bundles the composition, selects it, and renders H.264/AAC via the Remotion renderer.
- `public/narration.mp3`: the existing George narration, copied unchanged from the Python prototype.

The updated design keeps only the upper scene labels; the lower badges and WATER / 01 decoration are omitted. Branding remains unchanged. Scene starts and spoken animation cues are resolved from the original alignment rather than guessed durations. The clock reads Remotion's `useCurrentFrame()` divided by the composition fps, so rendering is independent of wall-clock speed.

No API keys are loaded by this project. No new speech was synthesized and no Gemini calls were made. The purpose is to validate the approved visuals and synchronization in the planned renderer; automated storyboard planning is a separate next step.
