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
| YouTube | youtube.com/channel/UCSYAA21xKuYOWtXsIkpOUsw (handle @transform.withpratik) |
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
- **Client plan pages:** build every client's workout + diet plan with the `fitness-plan-page` skill (`.claude/skills/fitness-plan-page/`): animated exercises with the working muscle lit up, 3 key points, one mistake to avoid, YouTube Shorts, meals that add up, check-ins. Pratik approved this format on 2026-12-29; reuse it, don't redesign it.
- Client plans hold names and health details. Never commit a client's plan file or page here: this repo is public.
- **Path from booking to plan (built 2026-12-29):** `/book/` slot → email to Pratik + intro reply drafted with the form link → Google Form answers → automatic first draft in dashboard > Plan drafts → Pratik edits and publishes → client sees the animated page. Free intro call for now; paid mode is one switch in dashboard > Calls.
- Booking hours: Monday to Friday, 7–8:30 am, 12–1 pm, 2–4 pm, 8–11 pm IST. He edits them himself, so read `site_settings.booking`, don't assume.
- The "Welcome aboard" message is sent when someone becomes a client, not after a free intro call.
- Automatic drafts are never sent to a client unchecked, and stop for under-18s, pregnancy, underweight with a fat-loss goal, or missing facts.
- Status: _booking, message templates, plan drafts and plan pages built; check-in process and pricing still to do_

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
- Status: _blood-flow reel v4 delivered; V1 "walk after meals" v1 edited 2026-11-01 (3D graphics, intense music)_

### WS3 — Website (Vercel)
- Repo layout (as of 2026-11-01, platform upgrade, PR `platform-upgrade`): folder-per-page clean URLs (`/calculator/`, `/book/`, `/transformations/` (menu label "Results"), `/review/`, `/science/`, `/nutrition/`, `/library/`, `/workouts/`, `/about/`, `/contact/`, `/privacy/`), client portal `portal/*/`, coach dashboard `admin/` (hash routes), `css/site.css` (public) + `css/app.css` (portal/admin, dark), `js/lib|pages|portal|admin/`, shared `partials/` synced by `scripts/sync-partials.mjs`, `supabase/migrations/` (source of truth for the DB; `schema.sql` is legacy), `supabase/functions/` (send-email, delete-account, youtube-push, ai-coach), tests in `tests/` (`npm test`, `node tests/db/access.mjs`, `node tests/db/coaching.mjs`, `node tests/e2e/run.mjs`). Setup and owner-only steps: `SETUP-V3.md`.
- Supabase project `trerqtscrsrlcfsnfetn`: RLS on every table, roles client/coach/admin, new sign-ups pending until approved, private photo/plan buckets with signed URLs, audit log, email outbox → `send-email` edge function (needs RESEND_API_KEY or BREVO_API_KEY secret), daily reminders gated by Site settings (off by default).
- Design system: **black and yellow only** (Pratik, 2026-12-29). Black #0A0A0A pages, #131313 / #1A1A1A bands and cards, yellow #FFD400 (hover #EDC000) for actions and whole blocks (hero, daily fact, call to action); white and grey for reading text only; red #FF5442 for errors only. Black text on yellow, never white. No other hues in charts, art, emails or icons. All colours live in the two palettes at the top of `css/site.css`. Type: Archivo. The site name is **Transform with Pratik** everywhere (decided 2026-12-29). Motion must carry information (charts draw, steps light up, sliders respond); no generic fade-ins, and everything respects reduced motion.
- Content rules on the site: no unverifiable stats (old "200+ clients", "98%" etc. removed); transformations need recorded written consent; reviews need consent + approval; client photos stay in the private `story-uploads` bucket until published; coach stats/credentials are editable in admin Site settings.
- Reviews and transformations: clients use `/review`; Pratik publishes from dashboard > Reviews (`publish_story`), or adds a review he received elsewhere by hand. Unpublishing a review archives its transformation.
- Science facts: `js/content/facts.js`. Every number must match the study's PubMed abstract; say who was tested; "linked to" for observational studies.
- **Phone first (Pratik, 2027-01-01).** Most clients only use a phone; he tests on an iPhone 15 Pro Max (430 x 739 visible). Every change is checked at 430, 390 and 360 wide, in WebKit as well as Chromium. Bottom tab bar on phones (Home, Exercises, Food, Calories, Login/My plan), "Get started" always in the top bar. Tap targets 44 px or more, form text 16 px or more, nothing hidden behind the bars, main action of a form reachable with a thumb. Never move a button that was just tapped; after a form is sent, bring the answer or the first mistake into view (`showErrors` does this); Back closes a menu, pop-up or form step before it leaves the page (`onBack`, `history.state.step`); sliders start unanswered; weight and height units are separate (people know kg and feet).
- Exercise library: text in `scripts/content/library/upper.txt` and `lower.txt` (plus 27 older ones in `scripts/content/exercises.mjs`), videos in `library/videos.json`, built by `scripts/build-exercises.mjs` into one page per muscle under `/workouts/`. Every exercise needs steps, 2+ cues, 2+ mistakes, a starting dose, a swap and a video whose title names that exact exercise (DeltaBolic first, then known coaches, physios, PureGym). He can edit any exercise or swap in his own video from the dashboard; his version wins.
- Food pairing ("What to add to your food"): `js/content/pairings.js`, built by `scripts/build-pairings.mjs` into `/food-pairing/`. Say what to add, why, who was tested, and whether it was people or a lab test. Say "nothing" when nothing helps. Numbers must match the PubMed record.
- App: the site installs from the browser (`/app/`, `site.webmanifest`, `sw.js` from `scripts/build-sw.mjs`). Exercises, food pairing and calculators work offline; client data is never stored by the service worker. Play Store steps: `docs/play-store.md`.
- Latest videos: YouTube's push service updates `site_settings.youtube_videos`. Do not scrape or poll YouTube.
- Picture of Pratik (his choice, 2027-01-02): the drawing in `assets/pratik/`, always cut out on brand yellow. Never use its original background: it shows Spider-Man and manga covers. The chart mark stays the logo and app icon.
- Inspect existing pages before changing them; extend the portal and calculator rather than replace them.
- SEO: one primary keyword per page, fast mobile load, embed reels/YouTube, link from Instagram bio.
- Repo conventions: keep a `CLAUDE.md` at repo root pointing to this skill.
- Personal apps: `apps/lean-bulk-daily/` — Pratik's installable daily checklist PWA (local storage only, no sign-in yet; Google sign-in could reuse the Supabase setup later). Self-contained; don't link it from the main nav unless asked. Plate-photo macro logging calls Gemini (default `gemini-3.6-flash`) or Claude directly from the browser with the user's own API key, stored only on their device and excluded from backups. Never commit a key. End-of-day macro check reminder is in-app; true background push would need a server (e.g. Supabase cron + Web Push).
- Still to do: Google link, Gemini key, Supabase Auth URLs + custom SMTP, email provider key, Google OAuth, WhatsApp number/prices/photo in Site settings, then switch on reminders (all in SETUP-V3.md); Vercel move; analytics.
- Google: one Apps Script (`google/Code.gs`) in transformwithpratik@gmail.com handles calendar, Meet links, Gmail drafts, website emails, the Sheets copy and form replies. No Gmail or Calendar connector is needed. The dashboard inserts its key; never commit a filled-in copy.
- AI: only `supabase/functions/ai-coach` holds the Gemini key (secret `GEMINI_API_KEY`, paid tier only). Names, emails and phone numbers are never sent. Clients agree first and must be 18+. Rules and safety checks are in `coach.ts`; test them with `tests/coach.test.mjs`.
- Daily message: email first, WhatsApp by one tap; automatic WhatsApp later (Pratik, 2026-12-29).
- A plan page shows the client's real numbers. Never start a client from another client's page; use New plan (`starterPlan`), which takes their targets and diet.
- `plan-kit/` is generated from the `fitness-plan-page` skill by `scripts/build-plan-kit.mjs`; change the skill, then rebuild.
- Status: _live since 2027-01-02: booking, plan drafts, food helper, daily message, phone version, exercises, food pairing and the app. Waiting for Pratik: Google link, Gemini key, sign-up emails. Owner steps are the checklist at the top of SETUP-V3.md_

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
- 2026-12-29 — WS3 — site brand name is Transform with Pratik (was GetFitWithPratik).
- 2026-12-29 — WS3 — reviews and transformations use the site's own form, not a Google Form (private photos, consent and one-click publishing).
- 2026-11-01 — WS3 — platform upgrade: Supabase-backed leads, reviews, transformations, portal and coach dashboard; emails via outbox + edge function; reminders off until launch; optional data-retention job not applied (owner decision).

## 4. Open questions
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
- 2026-12-29 — WS1: added the `fitness-plan-page` skill for animated client plan pages.
- 2026-11-01 — v0.7: added `references/instagram-reels.md` (Instagram editing standards), the 3D motion-graphics + audio kit `scripts/reel3d/`, and take-checking / intense-music notes in the reel playbook (walk-after-meals reel).
- 2026-11-01 — v0.8: WS3 updated for the platform upgrade (new repo layout, Supabase setup, content rules, remaining owner steps in SETUP-V3.md).
- 2026-11-02 — correction — Pratik confirmed the Instagram handle is @transform.withpratik (brand snapshot already correct; the claude.ai Project copy of this file, which still said @get.fitwithpratik, was synced).
- 2026-12-29 — v0.9: website renamed to Transform with Pratik; YouTube channel added to the brand snapshot; WS3 updated for the review form, science page, latest videos and motion rules.
- 2026-12-29 — v1.0: correction — website is black and yellow only; replaced the lime, charcoal and off-white palette across the site, portal, dashboard, emails, icons and share image.
- 2026-12-29 — v1.1: correction — booking is Monday to Friday and editable from his login; free intro call now, paid clients later; daily message by email first. Added the booking-to-plan path, Google script, AI rules and daily message to WS1 and WS3. Old brand name removed from the setup guides.
- 2026-12-29 — v1.2: two test agents (a client and Pratik himself) went through the site; about 40 problems fixed. New rules: text on a plan page must follow its targets (`syncWords`) and the client's diet (`dietClashes`); no fat-loss target for anyone underweight or under 18; unsaved work is never lost silently; every fix has a browser test in `tests/e2e/flows.mjs`. Capacity and hosting limits are in SETUP-V3.md.
- 2027-01-01 — v1.3: correction — he opened the site on his iPhone and the menu did not open; most clients use only a phone. Added the phone-first rules, bottom tab bar, 152-exercise library with videos by muscle, the food pairing section and the installable app to WS3; Play Store plan in docs/play-store.md. Four phone test agents went through it; their fixes are tested in `flow: phone test round`.
- 2027-01-02 — v1.4: phone version, booking and food helper live. Pratik's drawing added to the homepage banner, coach section, About, Book, Contact and the share image.
