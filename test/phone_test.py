# Handy-Test: Layout auf fünf Bildschirmgrößen und Bedienung mit echten Touch-Ereignissen.
# Aufruf: python3 test/phone_test.py      (Bibliotheken aus node_modules wie im Browsertest)
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import browser_test as bt
from playwright.sync_api import sync_playwright

OUT = os.environ.get('OUT', '/tmp/bg-phone')
os.makedirs(OUT, exist_ok=True)
fails = []
def check(ok, what):
    print(('ok  ' if ok else 'XX  ') + what)
    if not ok: fails.append(what)

LAYOUT = """() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden]') && !(e.closest('details') && !e.closest('details').open && !e.matches('summary')); };
  const small = [];
  for (const e of document.querySelectorAll('button, summary, label.check, a.btnlike, label.btnlike, select, input[type=number], input[type=text]')) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.height < 39.5) small.push((e.id || e.textContent.trim().slice(0, 20)) + ' ' + Math.round(r.height));
  }
  const fonts = [];
  for (const e of document.querySelectorAll('input[type=number], input[type=text], select')) {
    if (!vis(e)) continue;
    const f = parseFloat(getComputedStyle(e).fontSize);
    if (f < 16) fonts.push((e.id || '?') + ' ' + f);
  }
  const a = document.querySelector('#actions').getBoundingClientRect();
  const v = document.querySelector('#view').getBoundingClientRect();
  return { sw: document.scrollingElement.scrollWidth, iw: innerWidth, ih: innerHeight, small, fonts, actionsBottom: a.bottom, actionsTop: a.top, viewH: v.height, viewW: v.width };
}"""

def touch_drag(cdp, pts_from, pts_to, steps=12):
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts_from)]})
    for k in range(1, steps + 1):
        t = k / steps
        pts = [{'x': a[0] + (b[0] - a[0]) * t, 'y': a[1] + (b[1] - a[1]) * t, 'id': i} for i, (a, b) in enumerate(zip(pts_from, pts_to))]
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

def cam(page):
    return page.evaluate("() => { const P = window.__bg.preview; const c = P.camera.position, t = P.controls.target; return [c.x, c.y, c.z, Math.hypot(c.x - t.x, c.y - t.y, c.z - t.z)]; }")

def main():
    httpd = bt.serve()
    errors = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for (w, h) in [(320, 568), (360, 740), (390, 844), (844, 390), (768, 1024)]:
            ctx = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
            ctx.route('https://cdn.jsdelivr.net/**', bt.cdn)
            page = ctx.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto('http://127.0.0.1:8766/index.html'); page.evaluate('localStorage.clear()'); page.reload()
            bt.wait_built(page)
            # alle Schritte nacheinander öffnen und prüfen
            small, fonts = set(), set()
            for k in range(1, 6):
                page.evaluate(f"document.querySelector('#st{k}').open = true")
                page.wait_for_timeout(120)
                r = page.evaluate(LAYOUT)
                small.update(r['small']); fonts.update(r['fonts'])
            page.evaluate("document.querySelector('#out').scrollIntoView()")
            r = page.evaluate(LAYOUT); small.update(r['small'])
            page.evaluate("window.scrollTo(0, 0); document.querySelector('#side').scrollTop = 0")
            r0 = page.evaluate(LAYOUT)
            tag = f'{w}×{h}'
            check(r0['sw'] <= r0['iw'] + 1, f'{tag}: kein seitliches Scrollen ({r0["sw"]} ≤ {r0["iw"]})')
            check(not small, f'{tag}: Tippflächen ≥ 40 px' + (f' – zu klein: {sorted(small)[:6]}' if small else ''))
            check(not fonts, f'{tag}: Eingabefelder mit 16 px' + (f' – {sorted(fonts)[:6]}' if fonts else ''))
            check(r0['actionsBottom'] <= r0['ih'] + 1, f'{tag}: Knopf „Modell erzeugen“ im Bild (unten {round(r0["actionsBottom"])} ≤ {r0["ih"]})')
            check(r0['viewH'] >= min(300, 0.4 * h) - 1, f'{tag}: Ansicht {round(r0["viewW"])} × {round(r0["viewH"])} px')
            page.screenshot(path=f'{OUT}/layout_{w}x{h}.png')
            ctx.close()

        # Bedienung mit Touch auf 390 × 844
        ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, accept_downloads=True)
        ctx.route('https://cdn.jsdelivr.net/**', bt.cdn)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto('http://127.0.0.1:8766/index.html'); page.evaluate('localStorage.clear()'); page.reload()
        bt.wait_built(page)
        cdp = ctx.new_cdp_session(page)
        page.evaluate("window.__bg.built = null")
        page.tap('#bType button[data-v="haenge"]')
        bt.wait_built(page)
        check(page.evaluate("window.__bg.built.meta.type") == 'haenge', 'Brückentyp per Tippen gewählt (Hängebrücke)')
        page.evaluate("window.__bg.built = null")
        page.tap('label.check:has(#vRotate)')
        bt.wait_built(page)
        m = page.evaluate("({ rot: window.__bg.built.meta.rotate, depth: window.__bg.params.valley.depth, note: document.querySelector('#rotNote').textContent })")
        check(m['rot'] == 30 and m['depth'] >= 100, f'Drehung per Tippen: {m["rot"]}°, Tiefe {m["depth"]} mm – „{m["note"][:60]}…“')
        page.screenshot(path=f'{OUT}/touch_gedreht.png')
        box = page.locator('#three canvas').bounding_box()
        cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        c0 = cam(page)
        touch_drag(cdp, [(cx - 60, cy)], [(cx + 60, cy + 20)])
        page.wait_for_timeout(400)
        c1 = cam(page)
        check(math.dist(c0[:3], c1[:3]) > 5, f'3D-Modell mit einem Finger gedreht (Kamera {math.dist(c0[:3], c1[:3]):.0f} mm bewegt)')
        touch_drag(cdp, [(cx - 30, cy), (cx + 30, cy)], [(cx - 110, cy), (cx + 110, cy)])
        page.wait_for_timeout(400)
        c2 = cam(page)
        check(c2[3] < c1[3] * 0.95, f'mit zwei Fingern gezoomt (Abstand {c1[3]:.0f} → {c2[3]:.0f} mm)')
        page.tap('#btnBig'); page.wait_for_timeout(200)
        check(page.evaluate("document.querySelector('#view').classList.contains('big')"), 'Ansicht mit ⤢ vergrößert')
        page.tap('#btnBig'); page.wait_for_timeout(200)
        page.tap('.tabs button[data-tab="plates"]'); page.wait_for_timeout(300)
        check(page.evaluate("window.__bg.view") == 'plates', 'Druckplatten per Tippen')
        page.screenshot(path=f'{OUT}/touch_platten.png')
        page.tap('.tabs button[data-tab="model"]')
        page.tap('#st4 > summary'); page.wait_for_timeout(300)
        check(page.evaluate("document.querySelector('#st4').open && !document.querySelector('#st1').open"), 'nur ein Schritt offen (Beschriftung geöffnet, Tal und Brücke zu)')
        page.tap('#uLine1'); page.keyboard.type('Anna & Ben'); page.locator('#uLine1').blur()
        page.wait_for_timeout(300)
        check(page.evaluate("window.__bg.params.under.line1") == 'Anna & Ben', 'Text per Tastatur eingegeben')
        page.evaluate("window.__bg.built = null"); bt.wait_built(page)
        page.tap('#btnToOut'); page.wait_for_timeout(500)
        with page.expect_download(timeout=60000) as d:
            page.tap('#dl3mf')
        d.value.save_as(f'{OUT}/handy.3mf')
        check(os.path.getsize(f'{OUT}/handy.3mf') > 10000, f'Projektdatei per Tippen geladen ({os.path.getsize(f"{OUT}/handy.3mf") // 1024} KB)')
        page.screenshot(path=f'{OUT}/touch_ergebnis.png')
        br.close()
    httpd.shutdown()
    check(not errors, 'keine Konsolenfehler' + (f': {errors[:3]}' if errors else ''))
    print(f'{len(fails)} Fehler')
    return 1 if fails else 0

if __name__ == '__main__':
    sys.exit(main())
