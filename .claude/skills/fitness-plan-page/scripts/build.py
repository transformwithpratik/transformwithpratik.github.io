#!/usr/bin/env python3
"""Build a client's animated plan page: python3 scripts/build.py plan.json out/index.html [--moves extra-moves.js]

Reads the plan, merges it with assets/exercises.json, checks the numbers, and writes one self-contained HTML file.
Errors stop the build. Warnings are things to fix, or to tell Pratik about."""
import html, itertools, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / 'assets'
DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
HERO = ['squat', 'pulldown', 'rdl', 'ohp', 'curl', 'latraise', 'pushdown', 'hammer', 'cablelat', 'calf']  # look right at hero size
errors, warns = [], []
esc = lambda t: html.escape(str(t), quote=True)


def head(t):
    """Escape a heading and stop ranges like 2,150–2,200 or 12-week from splitting across lines."""
    return re.sub(r'(\d[\d,.]*–[\d,.]*\d(?: kg)?|\d+-week)', r'<span class="nw">\1</span>', esc(t))


def rich(t):
    """Escape, then allow **bold** and [text](https://link)."""
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', esc(t))
    return re.sub(r'\[([^\]]+)\]\((https://[^)\s]+)\)', r'<a href="\2" target="_blank" rel="noopener">\1</a>', t)


def shade(hexc, k, white=False):
    c = [int(hexc[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(v + (255 - v) * k if white else v * k):02X}' for v in c)


def merge_library(plan, moves_js):
    lib = json.loads((A / 'exercises.json').read_text())
    lib.update(plan.get('exercises', {}))
    src = (A / 'rig.js').read_text() + moves_js
    anims = set(re.findall(r'^ (\w+):\{', src[src.index('const EX={'):], re.M))
    used = {}
    for d in plan['days']:
        for it in d['items']:
            k = it['ex']
            if k not in lib:
                errors.append(f"{d['day']}: '{k}' is not in assets/exercises.json. Add it under \"exercises\" in the plan.")
                continue
            used[k] = e = lib[k]
            full = {**e, **it}
            for f in ('name', 'works', 'points', 'avoid', 'videos'):
                if f not in full: errors.append(f"{k}: missing '{f}'")
            if full.get('anim') and full['anim'] not in anims: errors.append(f"{k}: no movement called '{full['anim']}' in rig.js")
            if not full.get('anim'): warns.append(f'{k}: no animation, the card will have text only')
            if not full.get('videos') and k != 'walk': warns.append(f'{k}: no YouTube Short')
            for v in full.get('videos', []):
                if not re.fullmatch(r'[\w-]{11}', v['id']): errors.append(f"{k}: bad video id {v['id']}")
            if len(full.get('points', [])) != 3: warns.append(f'{k}: use exactly 3 key points')
            rest = plan.get('rest', {'compound': '90–120 s', 'isolation': '60 s'})
            if 'dose' in it:
                it['big'], it['small'] = it.pop('dose'), it.pop('detail', '')
            elif 'sets' in it and ('reps' in it or 'time' in it):
                n = f"{it['sets']} set{'' if str(it['sets']) == '1' else 's'} × "
                it['big'] = n + (it['time'] if 'time' in it else f"{it['reps']} reps {it.get('per', '')}".strip())
                it['small'] = 'Rest ' + it.get('rest', rest.get(e.get('rest'), '60 s'))
            else:
                errors.append(f"{d['day']} {k}: give sets + reps, sets + time, or dose")
            for f in ('sets', 'reps', 'time', 'per', 'rest'): it.pop(f, None)
    return used


def check_food(food):
    T = food['targets']
    for m in food['meals']:
        ks = [o['kcal'] for o in m['options']]
        m.setdefault('about', f'About {min(ks)} kcal' if min(ks) == max(ks) else f'About {min(ks)}–{max(ks)} kcal')
        for o in m['options']:
            calc = 4 * o['p'] + 4 * o['c'] + 9 * o['f']
            if abs(calc - o['kcal']) > max(25, .08 * o['kcal']): warns.append(f"{m['name']}, {o['name']}: macros give {calc} kcal, plan says {o['kcal']}")
            if food.get('maxFatPerMeal') and o['f'] > food['maxFatPerMeal']: warns.append(f"{o['name']}: {o['f']} g fat is over the {food['maxFatPerMeal']} g per-meal limit")
    combos = [[sum(o[k] for o in c) for k in ('kcal', 'p', 'c', 'f')] for c in itertools.product(*[m['options'] for m in food['meals']])]
    lo, hi = [min(c[i] for c in combos) for i in range(4)], [max(c[i] for c in combos) for i in range(4)]
    print(f'Any mix of meals gives {lo[0]}–{hi[0]} kcal, {lo[1]}–{hi[1]} g protein, {lo[2]}–{hi[2]} g carbs, {lo[3]}–{hi[3]} g fat')
    if lo[0] < T['kcal'][0] or hi[0] > T['kcal'][1]: warns.append(f"meal mixes run {lo[0]}–{hi[0]} kcal against a {T['kcal'][0]}–{T['kcal'][1]} target")
    if lo[1] < T['protein'] * .95: warns.append(f"lowest-protein mix is {lo[1]} g against {T['protein']} g")
    t = 4 * T['protein'] + 4 * T['carbs'] + 9 * T['fat']
    if not T['kcal'][0] * .97 <= t <= T['kcal'][1] * 1.03: warns.append(f"target macros add up to {t} kcal, not {T['kcal'][0]}–{T['kcal'][1]}")


def page(plan, used, moves_js):
    acc = plan.get('accent', '#FFD400').upper()
    colors = {'bg': acc, 'floor': shade(acc, .93), 'frame': shade(acc, .81), 'dim': shade(acc, .69), 'pad': shade(acc, .54), 'far': shade(acc, .48), 'farShort': shade(acc, .62, True)}
    css = (A / 'styles.css').read_text().replace('--y:#FFD400;--yd:#EDC000', f"--y:{acc};--yd:{colors['floor']}")
    food, guide, prog, anchor = (plan.get(k) for k in ('food', 'guidance', 'progress', 'anchor'))
    order = [i['ex'] for d in plan['days'] for i in d['items']]
    ids = plan.get('hero') or [k for k in HERO if k in order][:6] or [next(k for k in order if used[k].get('anim'))]
    data = {'colors': colors, 'lib': used, 'days': plan['days'], 'hero': [[used[k]['anim'], used[k]['name']] for k in ids if k in used]}
    if food: data |= {'meals': food['meals'], 'targets': food['targets']}
    if prog: data['progress'] = {'start': prog.get('start'), 'target': prog.get('target'), 'weeks': prog['weeks'], 'every': prog.get('every', 2)}
    li = lambda xs: ''.join(f'<li>{rich(x)}</li>' for x in xs)
    nav = [('train', 'Train')] + ([('eat', 'Eat')] if food else []) + ([('guide', guide.get('nav', 'Food rules'))] if guide else []) + ([('progress', 'Progress')] if prog else [])
    out = [f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(plan['title'])}</title>
<meta name="claude:search" content="An animated training and food plan. Pick a day of the week to see each exercise as a moving figure with the working muscle lit up, its sets and reps, key form points and links to YouTube Shorts. Meals can be swapped to see daily calories and macros. Bold gym poster look. Also: workout guide, exercise library, fitness coaching plan, client blueprint.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
{css}</style></head><body>
<header class="hero"><div class="in">
 <div class="htxt">
  <p class="brand">{esc(plan.get('brand', 'Transform with Pratik'))}</p>
  <h1>{head(plan['headline'])}</h1>
  <p>{rich(plan['intro'])}</p>
  <ul class="nums">{''.join(f'<li><span class="big">{esc(b)}</span><span>{esc(s)}</span></li>' for b, s in plan['stats'])}</ul>
  <nav class="jump" aria-label="Sections">{''.join(f'<a href="#{i}">{esc(t)}</a>' for i, t in nav)}</nav>
 </div>
 <div class="hfig"><canvas id="heroc" role="img" aria-label="Animated athlete cycling through the main lifts of the plan"></canvas><span class="hlab" id="herol" aria-hidden="true">{esc(data['hero'][0][1])}</span></div>
</div></header>
''']
    if plan.get('rules') or plan.get('safety'):
        out.append('<section class="band rules" aria-label="Rules for every session"><div class="in">' + ''.join(f"<div><h3>{head(r['h'])}</h3><p>{rich(r['p'])}</p></div>" for r in plan.get('rules', [])) + (f'<p class="safe">{rich(plan["safety"])}</p>' if plan.get('safety') else '') + '</div></section>\n')
    out.append('''<main>
<section class="band train" id="train"><div class="in">
 <h2>Every lift, moving</h2>
 <p class="lead">The muscle that should be working glows red. The white dotted line is the path to follow. Tap any animation to pause it.</p>
 <div class="tabs" role="tablist" aria-label="Training days" id="tabs"></div>
 <div class="dhead"><div><h3 id="dname"></h3><p id="dnote"></p></div><button id="pauseall" type="button">Pause all</button></div>
 <div class="cards" id="cards" role="tabpanel" aria-labelledby="dname"></div>
</div></section>
''')
    if food: out.append(f'''<section class="band eat" id="eat"><div class="in">
 <h2>{head(food['heading'])}</h2><p class="lead">{rich(food['lead'])}</p>
 <div class="tot" id="tot" aria-live="polite"></div><div id="meals"></div>
</div></section>
''')
    if guide: out.append(f'''<section class="band dig" id="guide"><div class="in">
 <h2>{head(guide['heading'])}</h2>{f'<p class="lead">{rich(guide["lead"])}</p>' if guide.get('lead') else ''}
 <div class="dg">{''.join(f"<div><h3>{head(x['h'])}</h3><p>{rich(x['p'])}</p></div>" for x in guide['points'])}</div>
 <div class="two">{''.join(f"<div><h3>{head(b['title'])}</h3><dl>" + ''.join(f'<div><dt>{esc(t)}</dt><dd>{rich(d)}</dd></div>' for t, d in b['items']) + '</dl></div>' for b in guide.get('boxes', []))}</div>
</div></section>
''')
    if prog or anchor:
        out.append('<section class="band prog" id="progress"><div class="in">')
        if prog:
            tg = prog.get('target')
            note = f"Straight-line pace to the middle of the {tg[0]}–{tg[1]} kg target. Real weeks will wobble around it." if tg and prog.get('start') else f"Weeks to check in. Week 0 is the day you start."
            out.append(f'''<h2>{head(prog['heading'])}</h2><div class="pg"><div><svg id="chart" role="img" aria-label="Check-in weeks{' with on-pace weight' if tg else ''}"></svg><p class="chartnote">{note}</p></div>
<div><h3>{head(prog['whenHeading'])}</h3><ul>{li(prog['measure'])}</ul>{f'<a class="up" href="{esc(prog["link"])}" target="_blank" rel="noopener">{esc(prog.get("linkText", "Send your check-in"))}</a>' if prog.get('link') else ''}</div></div>''')
        if anchor: out.append(f'<div class="twice"><h2>{head(anchor["heading"])}</h2><p>{rich(anchor["p"])}</p></div>')
        out.append('</div></section>\n')
    js = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    out.append(f'''</main>
<footer><div class="in"><p class="big">{esc(plan.get('closing', 'One workout, one meal, one day at a time.'))}</p>
<p>{esc(plan.get('signoff', 'Coached by Pratik, Transform with Pratik.'))}</p><p style="font-size:14px">The linked Shorts belong to their creators and open on YouTube.</p></div></footer>
<script>
{(A / 'rig.js').read_text()}
{moves_js}
</script>
<script>
const PLAN={js};
{(A / 'app.js').read_text()}</script>
</body></html>
''')
    return ''.join(out)


def main():
    args = sys.argv[1:]
    moves = ''
    if '--moves' in args:
        i = args.index('--moves'); moves = Path(args[i + 1]).read_text(); del args[i:i + 2]
    if len(args) != 2: sys.exit(__doc__)
    plan = json.loads(Path(args[0]).read_text())
    for f in ('title', 'headline', 'intro', 'stats', 'days'):
        if f not in plan: errors.append(f"plan is missing '{f}'")
    if errors: sys.exit('ERROR ' + '\nERROR '.join(errors))
    bad = [d['day'] for d in plan['days'] if d['day'] not in DAYS]
    if bad: errors.append(f'days must be one of {DAYS}, got {bad}')
    used = merge_library(plan, moves)
    if plan.get('food'): check_food(plan['food'])
    p = plan.get('progress') or {}
    if p.get('start') and p.get('target'):
        pace = abs(p['start'] - sum(p['target']) / 2) / p['weeks']
        print(f"Weight pace: {pace:.2f} kg a week ({pace / p['start'] * 100:.1f}% of body weight)")
        if pace / p['start'] > .01: warns.append('weight change is faster than 1% of body weight a week')
    if errors: sys.exit('ERROR ' + '\nERROR '.join(errors))
    out = Path(args[1]); out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page(plan, used, moves))
    n = sum(len({**used[i['ex']], **i}['videos']) for d in plan['days'] for i in d['items'])
    print(f'Built {out} ({out.stat().st_size // 1024} KB): {len(plan["days"])} days, {len(used)} different exercises, {n} Short links')
    for w in dict.fromkeys(warns): print('WARNING', w)


if __name__ == '__main__':
    main()
