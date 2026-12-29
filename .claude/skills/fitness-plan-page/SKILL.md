---
name: fitness-plan-page
description: Turn a client's workout and diet plan into an animated black-and-yellow web page with moving exercises, form points, YouTube Shorts, meals and check-ins. Use for any client, fitness or transformation plan.
---

# Animated fitness plan page

Pratik coaches as **Transform with Pratik**. When he asks for a client plan, or shares one from a Google Doc, Gemini or notes, build this page unless he asks for a document. The look is settled: he approved it, so reuse the kit and do not redesign it.

What the client gets, on one page that works on a phone in the gym:
- a poster-style opening with a moving athlete and 3 key numbers
- a tab per day; every exercise has an animation with the working muscle glowing red, sets, reps and rest, 3 key points, one mistake to avoid, and at least one YouTube Short
- meals with options to tap, adding up calories and macros
- food rules, check-ins and the consistency rule

## Files
- `assets/sample-plan.json`: a full plan with no personal details. Copy it to start.
- `assets/exercises.json`: 40 exercises with key points and Shorts already found.
- `assets/rig.js`, `app.js`, `styles.css`: the animated athlete and the page. Leave alone unless adding a movement.
- `scripts/build.py`: plan.json to one HTML file, with number checks. `scripts/check.py`: screenshots and layout checks.
- `references/plan-format.md`: every field. Read it before writing plan.json.
- `references/adding-movements.md`: read it only when an exercise has no animation.

## Steps

1. **Get the plan.** Read the whole source. Keep every number, food and note exactly as given, and shorten wording only. If there is no written plan, ask for goal, stats, days a week, equipment, diet type, injuries or medical conditions, and training history before writing one.
2. **Look for health flags** in the source: surgery, injuries, conditions, medicines, pregnancy, age under 18. Put a clear line in `safety` telling the client to get their doctor's OK first. Back any medical claim with a source and link it. Never write treatment advice, and never promise results.
3. **Copy the skill folder to the working folder** if it is read-only, then write `plan.json` there. Match each exercise to a library key. If only the name differs, override `name` or `alt`.
4. **Fill gaps in the library.** For an exercise that isn't there:
   - Write 3 key points (setup, movement, finish or tempo) and one common mistake.
   - Find a Short. Search `@DeltaBolic` on YouTube first, as most of the library comes from there and the style stays consistent; then physiotherapists or well-known coaches. The video must show that exact exercise.
   - Confirm each new link opens: `https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/shorts/ID` returns its title and channel, and a width smaller than the height means it is a Short. Never write a video ID from memory. Don't spend vidIQ credits on this without asking.
   - Animate it with `references/adding-movements.md`, or reuse a movement that looks the same.
5. **Build:** `python3 scripts/build.py plan.json out/index.html`. Fix every ERROR. For each WARNING, fix it, or tell Pratik if it comes from his numbers. Don't quietly change his targets.
6. **Check:** `python3 scripts/check.py out/index.html out/shots`, then open `poses.png` and `phone.png` and look at them. Mid-rep poses matter most: a joint bending the wrong way teaches bad form.
7. **Deliver** as an artifact named after the plan. If artifacts aren't available, send the HTML file. It starts private.
8. **Tell him** in a short message: what still needs his decision (health line, numbers that don't add up, missing links), which Shorts are new and unwatched, and what you added that wasn't in his plan. To share it: open the page, Share, choose "Anyone with the link", copy the link.

## Rules
- **Client privacy.** The page can hold a name, weight and health details, so anyone with the link sees them. Say so before he shares it. For a version to reuse or show publicly, take out the name, weight, photos and health details. Never commit a client's plan.json or page to GitHub: the website repo is public.
- Use the client's first name only.
- Never invent results, testimonials, qualifications or statistics.
- Default food is vegetarian-first Indian meals with everyday names (dahi, sabzi, chapati), in grams or household measures. Follow the client's diet type.
- Plain, direct wording. No hype, no body shaming, no crash diets. The builder warns when weight change is faster than 1% of body weight a week.
- The page doesn't save check-ins. `progress.link` sends the client to wherever Pratik collects them.
- When Pratik corrects something about the format, update this skill as well as the page.
