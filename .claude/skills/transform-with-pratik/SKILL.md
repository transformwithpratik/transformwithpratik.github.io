---
name: transform-with-pratik
description: Shared brand context and workstream playbooks for Transform with Pratik (fitness coaching brand). Use for any task on client onboarding, reels/YouTube scripts, fitness research, or the website.
---

# Transform with Pratik — Shared Context Skill

> **Updatable file.** When a decision is made in any workstream, update the
> relevant section and add a line to the Changelog at the bottom. Keep this file
> under ~400 lines; move long material into `references/` and link it.

## 0. Working rules (always apply)

1. **Capture every correction.** Whenever Pratik asks to edit or correct
   something (content, brand fact, code behaviour, tone, a script), do both:
   - save the correction to Claude's project memory, and
   - update this file in the same change: fix the affected section and add a
     Changelog line `YYYY-MM-DD — correction — what changed`.
2. **Commit, don't just chat.** Changes to this file and the website are
   committed to `transformwithpratik/transformwithpratik.github.io`
   (default branch `main`). Reference the related issue on the GitHub board
   (github.com/users/transformwithpratik/projects/1) when one exists.
3. **Read before acting.** Start every workstream session by reading this file;
   end it by updating that workstream's status line.

## 1. Brand snapshot (source of truth)

| Field | Value |
|---|---|
| Owner | Pratik Jain — SWE @ Google, certified fitness coach |
| Brand | Transform with Pratik |
| Instagram | @transform.withpratik (formerly @get.fitwithpratik) |
| Website | transformwithpratik.github.io → migrating to Vercel |
| GitHub | github.com/transformwithpratik |
| Audience | Busy working professionals in India, esp. software engineers |
| Promise | Sustainable, structured, measurable fitness that fits real life |
| Pillars | Science-backed fitness · Form & training · Vegetarian high-protein nutrition · Transformation & coaching · Lifestyle & habits · Travel & active living · Tech & fitness |
| Voice | Direct, practical, science-backed, natural Hinglish where it fits; no hype, no crash-diet or body-shaming language |

**Funnel:** Instagram/YouTube discovery → value content → website/DM → qualify → consult → onboard → transformation → testimonial/referral.

**Non-negotiables**
- Never invent qualifications, testimonials, client results, citations or statistics.
- Cite real studies (prefer systematic reviews/meta-analyses); say when evidence is preliminary.
- No fake urgency, guaranteed outcomes or pressure selling.
- Google-related content must follow Google's employee social media and
  confidentiality policies — confirm with the policy before filming office,
  benefits, or using Google branding/tags. (Status: **TO VERIFY**)

## 2. Workstreams

Each workstream runs in its own chat/session. Before starting, read this file and
the workstream's doc in `docs/workstreams/` (scope, open questions, kickoff
prompt, log); after finishing, update that doc and the status line here.

### WS1 — Client onboarding
- Assets: intake Google Form, onboarding doc, diet-plan template, check-in sheet, welcome message.
- Intake must cover: goals, training history, schedule/work hours, diet type (veg/non-veg/eggs), injuries/medical clearance, sleep, steps, budget/plan tier.
- Diet plans: calorie + protein targets from intake; vegetarian-first; Indian food examples; medical conditions → refer to doctor.
- Status: _not started_

### WS2 — Reels (Instagram)
Series (keep formats repeatable):
1. Travel reels — active travel, staying fit on trips
2. Fitness series — form fixes, myth-busting, training principles
3. Google-as-platform content — **policy check first** (see non-negotiables)
4. Tech × fitness — wearables, apps, AI, tracking
5. Lifestyle — routines, sleep, office-day nutrition
6. Google office & benefits — **policy check first**

Every script uses this template:
```
Series / episode:
Audience problem:
Hook (0–3s):
Body (what → why → what to do):
Evidence (study + 1-line takeaway):
Visuals / B-roll / on-screen text:
Edit notes (cuts, captions, music mood):
Caption (keywords first line):
CTA:
Goal: reach | trust | engagement | leads
```

**Editing reels:** follow `references/reel-editing.md` (source footage, takes, house
style, visuals, transitions, music mix, thumbnail, QA), `references/instagram-reels.md`
(Instagram specs, safe zones, ranking signals, retention checklist) and reuse the
3D motion-graphics kit in `scripts/reel3d/`. Key rules:
- Edit from the original camera files, never from a re-uploaded export.
- Section changes dip out then in — no overlapping crossfades.
- Opening moves (e.g. chair turn) at natural speed, not heavily sped up.
- When reusing text from an old export, copy only the letters + outline — never background.
- Original/royalty-free music ≈10 dB under the voice, ducked while speaking; final −14 LUFS.
- Reel cover: 1080×1920 black + yellow, hook on top, face clear, key content inside the centre 3:4.

**Animated explainer reels (no filming):** Pratik wants finished videos, not just
scripts. Format: 40–50 s flat 2D animation + AI voiceover, modelled on the
references he shared (push-up "scale" reel, calf-raises-while-brushing reel): one
curiosity question, one hero number made physical, study card with who/how
many/how long, a twist, a practical progression, outro SAVE + FOLLOW. Captions in a
white pill at the top, keywords brand yellow. Engine + pipeline:
`scripts/explainer2d/` (README). Voices: Pratik's cloned voice (Gemini voice
replication, through the `gemini-jobs` GitHub bridge: ~1–2 US cents a video) once he
approves the test (`"clone_approved": true` in that branch's `config.json`); vidIQ stock
voice "Liam" (≈ 28 vidIQ credits a video); or his own voice note.
Daily routine (from 2026-12-02): 22:40 IST concept check → build only after Pratik's YES →
video ready by morning. Voice: the cloned voice six nights a week once approved (until
then his voice note), vidIQ "Liam" on Saturday night (vidIQ plan = 150 credits a month).
AI video clips (Gemini Omni through the bridge) only when Pratik asks; capped at 120 s a month.
- Status: _blood-flow reel v4 delivered; V1 "walk after meals" v1 edited 2026-11-01 (3D graphics, intense music); animated Video 01 "How heavy is a push-up?" delivered 2026-12-01; Video 05 "Water before meals?" (AI voice) delivered 2026-12-24; Video 06 "Can curd lower inflammation?" (AI voice, new music) delivered 2026-12-25_

### WS3 — Website (Vercel)
- Repo layout (as of 2026-10-20): `index.html`, `css/`, `js/` (main, portal, supabase-client), `pages/` (calculator, book, transformations, feedback, admin), `portal/` (client login/signup, dashboard, plan, log, weekly, history, files), `supabase/schema.sql`. A Supabase-backed client portal already exists — extend it rather than rebuild.
- Inspect existing site before changing anything; preserve the calorie calculator logic, fix its page.
- Tasks: clean metadata (title, description, OG/Twitter cards, JSON-LD), refresh look & feel, deploy to Vercel, Google Sign-In, fix calculator page, add client tools (e.g. TDEE/macro calculator, protein planner, progress tracker, enquiry/application form).
- SEO: one primary keyword per page, fast mobile load, embed reels/YouTube, link from Instagram bio.
- Repo conventions: keep a `CLAUDE.md` at repo root pointing to this skill.
- Personal apps: `apps/lean-bulk-daily/` — Pratik's installable daily checklist PWA (local storage only, no sign-in yet; Google sign-in could reuse the Supabase setup later). Self-contained; don't link it from the main nav unless asked. Plate-photo macro logging calls Gemini (default `gemini-3.6-flash`) or Claude directly from the browser with the user's own API key, stored only on their device and excluded from backups. Never commit a key. End-of-day macro check reminder is in-app; true background push would need a server (e.g. Supabase cron + Web Push).
- Status: _audit done (see docs/workstreams/ws3-website.md); next: brand decision, Supabase safety check, calculator fix_

### WS4 — YouTube launch
- Decide: channel name (consistent with IG handle decision), positioning, format mix (long-form explainers + Shorts repurposed from reels), upload cadence, thumbnail style.
- Status: _not started_

### WS5 — Trend research & scripting
- Weekly: find trending fitness topics (IG/YouTube/Google Trends), back each with research, output ready-to-shoot scripts in the WS2 template, with edit notes.
- Status: _not started_

## 3. Decisions log
_Add decisions as `YYYY-MM-DD — WSx — decision`._
- 2026-10-30 — WS2 — Instagram handle is now @transform.withpratik.
- 2026-11-01 — WS2 — reel editing playbook adopted (`references/reel-editing.md`).
- 2026-12-01 — WS2 — alternate-day science content moves from image posts to 40–50 s videos; deliver finished animated explainers with AI voice (`scripts/explainer2d/`), not only scripts.
- 2026-12-25 — WS2 — Gemini through GitHub (`gemini-jobs` branch, key and voice ID as repo secrets): Pratik's cloned voice replaces nightly voice notes once he approves a test; Liam stays for Saturdays; AI video clips only on request.

## 4. Open questions
- Brand name: site says "GetFitWithPratik", Project says "Transform with Pratik" — which one?
- New YouTube handle? (Instagram decided: @transform.withpratik)
- Coaching plan tiers and pricing?
- Which qualifications/certifications to display (exact names)?
- Google social media policy constraints for workplace content?

## Changelog
- 2026-10-20 — v0.1 created: brand snapshot, 5 workstreams, script template.
- 2026-10-20 — v0.2: added working rules (capture corrections in memory + this file, commit to GitHub), recorded website repo layout.
- 2026-10-20 — v0.3: created 5 workstream docs in docs/workstreams/ with initial context and kickoff prompts; recorded website audit and brand-name question.
- 2026-10-21 — v0.4: deployed Lean Bulk Daily PWA to apps/lean-bulk-daily/.
- 2026-10-26 — v0.5: Lean Bulk Daily adds plate-photo macro estimation (carbs/fat tracking) and an end-of-day macro check reminder.
- 2026-10-30 — correction — Instagram handle updated to @transform.withpratik in the brand snapshot.
- 2026-10-31 — correction — reel edits: use the original camera footage (re-uploaded exports go blurry); slow the opening chair turn to natural speed; no overlap between habit transitions (dip out, then in).
- 2026-11-01 — correction — when rebuilding a sharp intro, transplant only caption letters, never background pixels (fixed broken pixels in the intro).
- 2026-11-01 — v0.6: added reel editing playbook `references/reel-editing.md` and WS2 editing rules.
- 2026-11-01 — v0.7: added `references/instagram-reels.md` (Instagram editing standards), the 3D motion-graphics + audio kit `scripts/reel3d/`, and take-checking / intense-music notes in the reel playbook (walk-after-meals reel).
- 2026-12-01 — correction — make finished animated explainer videos with an AI voice, not just scripts; added the 2D explainer engine `scripts/explainer2d/` (Video 01: push-ups vs bench press) and the WS2 note.
- 2026-12-02 — correction — one animated video a day: concept checked with Pratik at night, built only after his YES; his own voice note six days a week, vidIQ AI voice once a week; added `voice_timing.py` and `finish_local.py`.
- 2026-12-24 — v0.8: saved Video 05 (water before meals) source in `scripts/explainer2d/videos/video05_water/` with the newer helpers and props.
- 2026-12-25 — correction — reels in Pratik's cloned voice instead of nightly voice notes: added the Gemini bridge (`gemini-jobs` branch: workflow, job runner, setup guide) and `scripts/explainer2d/gemini_voice.py`.
- 2026-12-25 — correction — reels need proper music with drops and breaks: new pop-house music generator (Video 06, `scripts/explainer2d/videos/video06_fermented/audio.py`), music about -20 LUFS ducked -6 dB under the voice; saved Video 06 (fermented food) source.
