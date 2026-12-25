# explainer2d — animated explainer reels (no filming)

Flat 2D animated science explainers, modelled on the reference reels Pratik shared
(push-up "scale" reel, calf-raises-while-brushing reel). First used for Video 01
"How heavy is a push-up?" (2026-12-01). Everything is original: own character, own
music and sound effects, no stock clips, no other creator's characters or scenes.

## Daily routine (scheduled task "Daily reel: night concept check")
- 22:40 IST: the run proposes tomorrow's concept (verified facts + script, one sentence
  per line + scene plan) and waits. Nothing is built without Pratik's YES.
- After YES, the same session builds the video and sends it before morning.
- Voice: Pratik's cloned voice on six nights once `"clone_approved": true` in the
  `gemini-jobs` branch's `config.json` (until then his voice note); the vidIQ AI voice "Liam"
  on Saturday night (about 28 vidIQ credits; check `vidiq_balance` first, 150 a month).

## Build steps
1. **Script** → one sentence per line in `lines.json` (the timing step relies on it).
2. **Voice + word times**
   - *Voice note (default, free):* the note arrives as a chat attachment.
     `python3 voice_timing.py voice.m4a lines.json data` → `data/timing.json`
     (line starts/durations + word starts) and `data/timing.js` (copy to `engine/`).
     It finds pauses, anchors sentences to them and spreads words by syllables
     (tested: about 0.05 s average error). Ask Pratik to pause briefly between sentences.
   - *Cloned voice (Gemini, default once approved):* needs push access (add_repo, access
     push). `python3 gemini_voice.py videoVV lines.json data` → `data/voice.wav`,
     `data/timing.json` and `data/timing.js` (copy to `engine/`). It pushes a job to the
     `gemini-jobs` branch, GitHub Actions makes the voice and word timings, and the script
     waits (about 2–4 min). `--voice Puck` for a prebuilt voice. On an error it exits 1 with
     the reason: tell Pratik and ask for a voice note instead.
   - *AI voice (weekly):* `vidiq_voiceover_generate` with `scriptLines` (one per line) →
     line starts; `vidiq_edit_media` `transcribe_media` on the MP3 (1 credit) → word starts
     (clamp each line's first word to its line start).
3. **Scenes** → edit `engine/anim.js`: `LINES` (s/d from step 2; caption chunks of ≤ 3–4
   words, `*word` = brand-yellow highlight), `TOTAL` = voice length + 0.9 s, the scene list
   `SC` and scene functions. Reuse: character rig (`standing`, `pushupPose` toes/knees/
   decline, `supine`, wave), muscle highlights, props (force plate + LCD, plyo box, mat,
   bench, rack, plate, band), cards (`tag`, bar card, study card with people icons,
   ladder), `hookTitle`, outro (SAVE + typed FOLLOW handle), `renderCover()`.
   Draw new props in the same flat style. Layout: captions y≈236–350, hook title y≈478,
   floor y=1330, chips at y≈1410 (keep text above y≈1450), nothing important in the right
   rail below y≈1150. Rules: `references/instagram-reels.md`, `references/reel-editing.md`.
   Newer helpers and props (heads with hair/bun, clothes colours, `hold` pose, glass, bottle,
   thali, bathroom scale, calendar card, chat phone, balance scale) are in
   `videos/video05_water/` (Video 05, water before meals): start a new video from the newest
   copy in `videos/`.
   **Music (from Video 06, Pratik's correction):** use `videos/video06_fermented/audio.py`, not the
   old soft bed: an original pop-house track (112 BPM: kick, clap, hats, bass, chord stabs, a pluck
   melody) with real drops and breaks timed to the story: impact + filtered intro with a snare build,
   drop on the first content scene, a tape stop and a full break on the twist line, impact and drop
   after it, a half-time breakdown on the caveat line, a build into the takeaway, an end hit after the
   last word. Music about -20 LUFS before ducking, ducked -6 dB under speech.
4. **Check frames** → `node snap.js snaps 0 5 12 20 30 42` and `node snap.js snaps cover`
   (PNG per time; `snaps/meta.json` has scenes + word times). Fix overlaps first.
5. **Render** → `node render.js out` (one MP4 per scene, ~0.1 s/frame), then
   `ffmpeg -f concat -safe 0 -i out/list.txt -c copy out/silent.mp4`.
   Re-render one scene: `node render.js out <sceneName>`.
6. **Sound bed** → adapt the cue list in `audio.py` to the new scenes, then
   `python3 audio.py snaps/meta.json data/bed.wav` (music arranged to the script, whoosh/
   pop/rise/ding/impact/typing at the cues; bed ≈ −24 LUFS, ducked −5 dB under speech,
   HPF 70 Hz, dip 2.5 kHz; set `TOTAL` there too).
7. **Finish**
   - *Voice note or cloned voice:* `python3 finish_local.py out/silent.mp4 voice.m4a data/bed.wav out/final.mp4`
     (cloned voice: `data/voice.wav` in place of `voice.m4a`)
     (levels the voice to −14.5 LUFS, mixes, limits peaks, muxes; prints loudness).
     Send the MP4 with SendUserFile.
   - *AI voice:* mux the bed (`ffmpeg -i out/silent.mp4 -i data/bed.wav -map 0:v -map 1:a
     -c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart out/video_bed.mp4`), push it
     to the `reel-media` branch (the chat sandbox cannot reach vidIQ storage), import with
     `vidiq_video_upload` (raw.githubusercontent.com URL), `normalize_loudness` the
     voiceover to −14.5 LUFS, then `vidiq_compose` (one video scene, `keepNativeAudio: true`,
     voiceover = the normalised MP3, `captions: {style: "none"}`) → final MP4 link.
8. **QA** → 1 fps contact sheet, duration matches the voice, −14 LUFS ±1, peaks ≤ −1 dBFS.
