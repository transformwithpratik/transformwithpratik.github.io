# WS3 — Website (Vercel)

## Goal
Turn the site into a stable lead-generation and client-service asset: clean
metadata and SEO, refreshed look, deployed on Vercel, Google sign-in, working
client tools.

## Current state (audit 2026-10-20)
- Stack: plain HTML/CSS/vanilla JS, no build step; Supabase (Postgres, Auth,
  Storage); optional Web3Forms + Google Apps Script for Sheets backup.
- Public pages: `index.html`, `pages/` calculator, book, transformations,
  feedback; admin at `pages/admin.html`.
- Client portal: `portal/` (login, signup, dashboard, plan, log, weekly,
  history, files). Schema in `supabase/schema.sql`.
- README describes Netlify deploy; most recent commit deleted `CNAME`
  (custom domain mapping removed).
- **Metadata:** each page has only charset, viewport, `<title>` and (homepage
  only) a meta description. No canonical URLs, Open Graph, Twitter cards,
  JSON-LD, favicon/manifest references or analytics found.
- **Brand mismatch:** site uses "GET FIT WITH PRATIK / GetFitWithPratik";
  Project brand is "Transform with Pratik". Needs a decision before SEO work.
- Design: yellow/black brutalist aesthetic (per README).

## Task list (in order)
1. Decide brand name for the site (blocks titles/SEO).
2. Verify Supabase config in `js/supabase-client.js` uses only the public anon
   key; confirm row-level security policies in `schema.sql` protect client data.
3. Fix calculator page: review formula (Mifflin-St Jeor recommended), inputs,
   activity factors, mobile layout; add protein/macro output.
4. Metadata pass: unique titles/descriptions, canonical, OG/Twitter images,
   JSON-LD (Person + LocalBusiness/ProfessionalService), favicon, `robots.txt`,
   `sitemap.xml`; `noindex` on admin and portal pages.
5. Vercel: import repo, set env/config, custom domain (if any), redirects from
   GitHub Pages.
6. Google sign-in via Supabase Auth (Google provider) on portal login/signup.
7. Look & feel refresh (mobile-first, keep what works).
8. New client tools: e.g. TDEE/macro planner, protein-per-meal planner,
   progress tracker charts in portal, application form.
9. Analytics + promotion: GA4 or privacy-friendly alternative, embed reels and
   YouTube, link-in-bio landing page, basic keyword plan.

## Working rules
- Branch + pull request for every code change; nothing goes live unreviewed.
- Never commit secret keys; only the Supabase anon key may be public.

## Open questions
- Custom domain owned? (CNAME was just deleted.)
- Is the Supabase project live and in use by real clients right now?

## Kickoff prompt
> Work on WS3 (website). Read the skill file and docs/workstreams/ws3-website.md.
> Ask me the 3 open questions, then do tasks 2 and 3 (Supabase safety check and
> calculator fix) on a branch and open a PR.

## Status
Platform upgrade built (branch `platform-upgrade`): new public site, calculators, booking and
feedback flows, nutrition hub, client portal, coach dashboard, Supabase schema/RLS/edge
functions (live). Next: owner setup steps in SETUP-V3.md, then Vercel and analytics.

**December 2026 round (live since 2026-12-29):** `/review` form with publishing from the dashboard,
`/science` with 14 checked studies, latest YouTube videos, protein thali, before and after slider,
rename to Transform with Pratik.

**Booking and AI round (live since 2027-01-02; Google and Gemini still to be connected):** slot booking, Google link, plan drafts and plan pages, food helper,
daily message. Steps only Pratik can do are the checklist at the top of SETUP-V3.md.

**Phone version (live since 2027-01-02):** bottom tab bar, installable app that works offline,
152 exercises by muscle with videos, "What to add to your food", and the fixes from four phone test agents. Includes PR #3.

## Log
- 2026-10-20 — workstream created; initial audit recorded.
- 2026-11-01 — platform upgrade: Supabase security hotfix and new schema applied live; site rebuilt; browser tests added; see SETUP-V3.md.
- 2026-12-29 — review and transformation form, science page, YouTube updates, motion and mobile fixes built on PR #1; brand name decided; waiting for Pratik's OK to go live.
- 2026-12-29 — correction from Pratik: black and yellow theme only. Whole site, portal, dashboard, emails, icons and share image recoloured on PR #1; browser tests now fail on hard-to-read text.
- 2026-12-29 — black and yellow site put live (PR #1 merged). Booking, Google link, plan drafts, food helper and daily message built on branch `booking-ai-coach`.
- 2026-12-29 — a client agent and an admin agent tested the new build on a private copy; all reported problems that block or annoy people fixed. Found that the phone menu on the live site opens only as a strip: fix in PR #4. Hosting decision needed: GitHub Pages does not allow business sites.
- 2027-01-01 — correction from Pratik: the site must be easy on a phone, because most clients only use one. Four test agents used it as a visitor, a learner, a client and a coach in the iPhone browser engine; their findings are fixed and each has a browser test (`flow: phone test round`). Built on branch `phone-app-library`.
- 2027-01-02 — Pratik merged PR #5 and the phone version, booking, plan drafts and food helper went live (three migrations, three functions). His drawing added to the homepage, About, Book, Contact and the share image.
