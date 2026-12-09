# craft AI video: first media prototype

Two short, narrated portrait MP4s explaining evaporation:

- `output/puddle-male.mp4`: George, British English, approximately 19 seconds.
- `output/puddle-female.mp4`: Alice, British English, approximately 20 seconds.

Both are 1080 × 1920 at 30 fps, with animated explanatory diagrams and burned-in captions. Caption highlighting and scene transitions use ElevenLabs character alignment. SRT captions, source audio and alignment data are saved alongside the videos.

## Scope

This is a media-quality prototype, not the complete application. The script and diagrams were authored for this sample; Gemini planning and Remotion rendering are not wired up. Pillow draws the diagrams and FFmpeg encodes H.264/AAC video. No music, publishing or scheduling is included. The short duration deliberately differs from the full product's 60–90-second requirement.

The configured male and female library voices both returned `paid_plan_required`: the free plan cannot use those library voices over the API. The prototype instead uses premade George and Alice voices with `eleven_multilingual_v2`. The original prototype used explicit fallbacks; on 2026-12-09 George and Alice were also selected in `.env.local` with user authorization. Voice generation consumed the account's available credits; the exact remaining balance could not be read because the key lacks `user_read`. It also lacks `voices_read`; neither permission prevents the successful speech-generation calls.

## Reproduce

Run from the repository root with Python 3 and Pillow available:

```sh
python3 -m pip install --target prototype/vendor imageio-ffmpeg
python3 prototype/generate_audio.py --defaults
python3 prototype/render.py
```

Generation reads `.env.local` privately and reuses a cached pair only when the audio is nonempty and its alignment JSON has usable characters and finite, ordered timestamps. Missing or invalid pairs are regenerated. Provider errors, invalid responses and write failures produce a nonzero exit status after both voices are attempted. This lightweight cache check does not decode the audio or fingerprint the input configuration; remove cached pairs when changing script, voice or model. Re-rendering does not call an API or consume credits. Omitting `--defaults` uses the currently configured voices. Network access is required for synthesis and initial dependency installation. Fonts are taken from macOS.

`output/voice-selection.json` records the fallback voices. The files are a local preview; no subscription was changed and nothing was posted to Instagram.

Offline regression checks (no provider calls):

```sh
python3 -m unittest discover -s prototype -p 'test_generate_audio.py'
```
