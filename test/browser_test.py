# Browser-Test ohne Internet: Playwright mit Chrome, Bibliotheken aus node_modules statt jsDelivr.
# Aufruf: python3 test/browser_test.py [typen …]   (Standard: alle sieben Brückentypen)
# Ergebnis: Bildschirmfotos, Projektdateien, STL und Prüfberichte in /tmp/bg-browser
import os, sys, threading, http.server, socketserver, functools, mimetypes, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NM = os.environ.get('NODE_MODULES', '/home/claude/bg-dev/node_modules')
OUT = os.environ.get('OUT', '/tmp/bg-browser')
os.makedirs(OUT, exist_ok=True)
TYPES = sys.argv[1:] or ['bogen', 'balken', 'viadukt', 'fachwerk', 'stabbogen', 'haenge', 'schraegseil']

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except (BrokenPipeError, ConnectionResetError): pass

def serve():
    handler = functools.partial(H, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(('127.0.0.1', 8766), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

def cdn(route):
    url = route.request.url
    rest = url.split('cdn.jsdelivr.net/npm/', 1)[1]
    if rest.startswith('@'):
        scope, name_ver, path = rest.split('/', 2)
        pkg = scope + '/' + name_ver.split('@')[0]
    else:
        name_ver, path = rest.split('/', 1)
        pkg = name_ver.split('@')[0]
    f = os.path.join(NM, pkg, path)
    if not os.path.exists(f):
        print('fehlt:', url); route.abort(); return
    ct = mimetypes.guess_type(f)[0] or 'application/octet-stream'
    if f.endswith('.js') or f.endswith('.mjs'): ct = 'text/javascript'
    if f.endswith('.wasm'): ct = 'application/wasm'
    route.fulfill(status=200, body=open(f, 'rb').read(), headers={'Content-Type': ct, 'Access-Control-Allow-Origin': '*'})

def wait_built(page, timeout=90000):
    page.wait_for_function("() => window.__bg && window.__bg.built && document.querySelector('#busy').hidden", timeout=timeout)

def main():
    httpd = serve()
    errors = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = br.new_context(viewport={'width': 1400, 'height': 860}, accept_downloads=True)
        ctx.route('https://cdn.jsdelivr.net/**', cdn)
        page = ctx.new_page()
        page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto('http://127.0.0.1:8766/index.html')
        page.evaluate("localStorage.clear()")
        page.reload()
        wait_built(page)
        page.evaluate("document.querySelector('#st4').open = true")
        page.fill('#uLine1', 'Anna & Ben')
        page.dispatch_event('#uLine1', 'change')
        page.fill('#uFront', 'Anna & Ben')
        page.dispatch_event('#uFront', 'change')
        page.evaluate("document.querySelector('#st4').open = false")
        for t in TYPES:
            page.evaluate("window.__bg.built = null")
            page.click(f'#bType button[data-v="{t}"]')
            wait_built(page)
            page.wait_for_timeout(400)
            page.screenshot(path=f'{OUT}/{t}_modell.png')
            info = page.evaluate("() => ({ meta: window.__bg.built.meta, warn: window.__bg.built.warnings, rep: window.__bg.built.report })")
            print(t, '| Spannweite', round(info['meta']['span'], 1), 'mm | Teile', [(p['count'], p['name']) for p in info['meta']['parts']],
                  '| Wechsel', info['rep']['swaps'], '| g', info['rep']['material_g'], '| Probleme', info['rep']['issues'], '| Hinweise', info['warn'])
            page.click('.tabs button[data-tab="plates"]')
            page.wait_for_timeout(300)
            page.screenshot(path=f'{OUT}/{t}_platten.png')
            page.click('.tabs button[data-tab="model"]')
            for btn, suffix in [('#dl3mf', '.3mf'), ('#dlStl', '_STL.zip'), ('#dlRep', '_Pruefbericht.txt')]:
                with page.expect_download(timeout=60000) as d:
                    page.click(btn)
                d.value.save_as(f'{OUT}/{t}{suffix}')
        br.close()
    httpd.shutdown()
    print('Konsolenfehler:', errors or 'keine')
    return 1 if errors else 0

if __name__ == '__main__':
    sys.exit(main())
