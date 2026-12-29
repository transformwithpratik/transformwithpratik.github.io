# plan.json format

Start from `assets/sample-plan.json`. Every value is plain text. In `intro`, `safety`, `lead` and `p` fields, `**bold**` and `[text](https://link)` also work. Leave out any optional section and it disappears from the page and the menu.

| Field | What it holds |
|---|---|
| `title`, `headline`, `intro` | Tab title, big headline, 1–2 sentence promise in the client's terms |
| `stats` | 2–3 pairs: `["87 to 78–80 kg", "drop 7–9 kg of fat"]` |
| `brand`, `signoff`, `closing` | Optional. Defaults say Transform with Pratik |
| `accent` | Optional page and stage colour. Default `#FFD400`. Keep it bright: the athlete is black |
| `hero` | Optional list of exercise keys shown in the big animation. Picked automatically if left out |
| `rules` | 3 items `{h, p}`: progression, steps, sleep |
| `safety` | One line on who needs medical clearance |
| `rest` | `{"compound": "90–120 s", "isolation": "60 s"}` |
| `days` | See below |
| `food` | Optional: `heading`, `lead`, `targets`, `meals`, `maxFatPerMeal` |
| `guidance` | Optional: `nav`, `heading`, `lead`, `points` (3 or 6 of `{h, p}`), `boxes` (2 of `{title, items: [[term, text]]}`) |
| `progress` | Optional: `heading`, `weeks`, `every`, `whenHeading`, `measure`, `link`, `linkText`, and `start` + `target` `[low, high]` in kg for the weight chart |
| `anchor` | Optional `{heading, p}`, such as Never miss twice |
| `exercises` | Extra library entries used only in this plan |

## Days

```json
{"day": "mon", "tab": "Upper", "title": "Upper body", "note": "Strength and big compound lifts.",
 "items": [
  {"ex": "bench", "sets": 3, "reps": "6–8"},
  {"ex": "splitsquat", "sets": 3, "reps": "10", "per": "per leg"},
  {"ex": "plank", "sets": 3, "time": "45–60 s"},
  {"ex": "treadmill", "dose": "15 min", "detail": "Incline 10–12%, 4.0–4.5 km/h"}],
 "checklist": {"title": "Weekly reset", "items": ["..."]}}
```

- `day` is `mon` to `sun`. Use only the days the client has; the page opens on today's.
- `ex` is a key in `assets/exercises.json`. Any library field (`name`, `alt`, `points`, `avoid`, `videos`, `works`, `anim`) or `rest` can be overridden on one item.
- `tab` is one short word.

## Food

`targets`: `{"kcal": [2150, 2200], "protein": 160, "carbs": 275, "fat": 48, "fatIsCap": true}`
Each meal: `{"name": "Lunch", "options": [{"name": "...", "items": ["..."], "p": 44, "c": 78, "f": 9, "kcal": 570}]}` with 1–2 options. The first option is selected at the start.
Set `maxFatPerMeal` when the client's plan caps fat per meal; the builder then checks every option.

## Exercise entry

```json
"pushup": {"name": "Push-up", "alt": "Hands on a bench to make it easier", "anim": "pushup", "rest": "isolation",
 "works": "chest, triceps", "points": ["setup", "movement", "finish or tempo"], "avoid": "the most common mistake.",
 "videos": [{"id": "4Bc1tPaYkOo", "label": "Fix these push-up mistakes", "by": "DeltaBolic"}]}
```

`avoid` reads on from the word "Avoid", so start it in lower case. `rest` is `compound` or `isolation`. `anim` can reuse a movement that looks the same, or be `null` for a text-only card.
