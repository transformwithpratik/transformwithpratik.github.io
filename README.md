# gemini-jobs — Claude ↔ Gemini bridge

Claude's workspace can reach GitHub but not Google's API, so this branch lets Claude use
Gemini through GitHub Actions: Claude pushes a job file to `jobs/`, the workflow calls the
Gemini API with the key stored as a GitHub secret, and the results land in `results/<id>/`.
Used for the reel voice (Pratik's cloned voice) and, when asked, short AI video clips.
Not part of the website (the site builds from `main`).

## One-time setup (Pratik)
1. **Billing and credits first.** In Google AI Studio, claim the Google AI Pro monthly Cloud
   credits and set up Cloud billing (Google asks for a small prepayment). Do this *before*
   recording: with billing active, AI Studio and the API count as paid services, so the
   recordings and scripts aren't used to improve Google's products.
2. **Clone the voice** in AI Studio → Generate speech → Voice replication
   (aistudio.google.com/generate-speech), in the same project as the API key:
   - Reference clip, 10–30 s: read the script below in your normal reel voice.
   - Consent clip, same mic and room: read the consent sentence AI Studio shows you, word for
     word (you confirm you own the voice and agree to Google making a synthetic voice model
     from it; the exact text is also in Google's voice replication docs).
   - Preview it, then copy the `voice_...` ID (not a `voicekey_...`, which expires in 7 days).
3. **Add two repository secrets** (Settings → Secrets and variables → Actions → New repository
   secret): `GEMINI_API_KEY` = the API key, `GEMINI_VOICE_ID` = the `voice_...` ID.
4. Tell Claude "done": Claude runs a `check` job and a short test in the cloned voice. After
   Pratik approves the test, Claude sets `"clone_approved": true` in `config.json` and the
   nightly reels use the cloned voice (Liam on vidIQ stays for Saturdays).

Reference script (about 25 s; same energy and pace as the reels):
> Quick question: how much water do you drink before lunch? Most people I talk to guess, and
> that's fine. Here's what I do. Two glasses before each meal, a short walk after dinner, and
> dal or paneer on the plate for protein. Nothing fancy, nothing extreme. Small habits, done
> every day, add up faster than you think. Save this, and tell me which one you'll try first.

Recording tips: quiet room (fan and AC off), phone or laptop 15–20 cm from your mouth, no
music, natural pace, 2–3 takes and keep the best one. Re-record if the preview sounds off.

## Jobs (Claude)
Push `jobs/<id>.json` (id: letters, digits, `.`, `_`, `-`) to this branch; read
`results/<id>/status.json` (`ok`, `error`, cost estimate). To run a job again, add `"rerun": 1`
(or one higher than the last run).
- **Voice**: `{"type": "tts", "voice": "pratik", "lines": ["One sentence.", "Another."], "words": true}`
  → `voice.wav` (24 kHz mono) and `words.json` (`[[word, start, end], ...]`, faster-whisper).
  `voice`: `pratik` (the secret voice ID), `default` (Puck) or a prebuilt name such as `Kore`.
  Optional: `style` (how to say it; never read aloud), `mode: "lines"` (one request per
  sentence, writes `line_starts.json`), `model`.
- **AI video**: `{"type": "video", "prompt": "...", "seconds": 8}` → `clip.mp4`, 9:16 720p,
  Gemini Omni Flash. Only when Pratik asks for real footage; capped per month in `config.json`.
- **Check**: `{"type": "check"}` → whether the key works and the voice ID exists.

From the reel engine, `scripts/explainer2d/gemini_voice.py` (branch `reel-engine`) does the
voice job end to end and writes the engine's timing files.

## Costs (Gemini API, December 2026 prices)
- Voice: Gemini 3.8 Flash TTS is billed per audio token (25 per second): about 1–2 US cents
  for a 45 s reel. Creating the cloned voice has no separate charge.
- Video: Gemini Omni Flash costs about $0.07 per second at 720p and needs the paid tier.
  `video_monthly_cap_seconds` (120 s ≈ $8.40) keeps it inside the AI Pro credits.
- `ledger/<year-month>.json` keeps a running estimate. Results older than 21 days are deleted.

## Safety
- The API key and voice ID live only in GitHub secrets, never in files, chat or logs.
- Voice recordings never go into this repo (the branch is public); they stay in AI Studio.
- To stop: delete the secrets, or disable the workflow in the Actions tab. To delete the
  cloned voice: AI Studio, or `DELETE /v1beta/voices/<id>`.
