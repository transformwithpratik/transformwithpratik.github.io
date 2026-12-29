#!/usr/bin/env python3
"""Look at a built page: python3 scripts/check.py out/index.html shots/

Opens every day at phone, tablet and desktop width, reports script errors and sideways scroll, and saves:
  poses.png    every movement used, at start, mid-rep and end. Read this one: check joints bend the right way.
  phone.png, tablet.png, desktop.png    the page itself."""
import shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

page_file, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
chrome = next((p for p in map(shutil.which, ('google-chrome', 'chromium', 'chromium-browser')) if p), None)
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=chrome) if chrome else p.chromium.launch()
    for name, w, h in (('phone', 390, 844), ('tablet', 760, 1400), ('desktop', 1280, 860)):
        pg = b.new_page(viewport={'width': w, 'height': h}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(page_file.as_uri(), wait_until='domcontentloaded'); pg.wait_for_timeout(1200)
        pg.screenshot(path=str(out / f'{name}.png'))
        for d in pg.eval_on_selector_all('#tabs button', 'e=>e.map(x=>x.dataset.d)'):
            pg.click(f'#tab-{d}'); pg.wait_for_timeout(120)
            over = pg.evaluate('document.documentElement.scrollWidth-innerWidth')
            if over > 0: bad += 1; print(f'{name} {d}: scrolls sideways by {over}px')
        if errs: bad += 1; print(name, 'script errors:', errs)
        if name == 'desktop':
            pg.evaluate("""()=>{const ids=[...new Set(PLAN.days.flatMap(d=>d.items.map(i=>({...PLAN.lib[i.ex],...i}).anim)).filter(Boolean))];
              document.body.innerHTML='<div id=r style="display:grid;grid-template-columns:repeat(6,200px);gap:6px;padding:6px;background:#333;color:#fff;font:12px sans-serif;width:1242px"></div>';
              for(const id of ids)for(const u of [0,.5,1]){const d=document.createElement('div');d.textContent=id+' '+['start','mid','end'][u*2];const c=document.createElement('canvas');c.width=400;c.height=278;c.style.width='200px';d.append(c);r.append(d);
                const x=c.getContext('2d');x.scale(400/360,400/360);const E=EX[id];E.fn?drawFrame(x,id,E.cyc*(u*.5+.05)):drawFrame(x,id,0,u)}}""")
            pg.locator('#r').screenshot(path=str(out / 'poses.png'))
        pg.close()
    b.close()
print('Problems found' if bad else 'No script errors and no sideways scroll at any width', '- now look at the pictures in', out)
sys.exit(1 if bad else 0)
