"""Run with Playwright and Chromium. Static pages must never contact leaderboard services."""
import shutil
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path(__file__).resolve().parents[1])))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
url = base + (sys.argv[1] if len(sys.argv)>1 else '')
requests, errors = [], []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    p = browser.new_page(viewport={'width':844, 'height':390}, has_touch=True)
    p.on('pageerror', lambda e: errors.append(e))
    p.on('request', lambda r: requests.append(r.url))
    p.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    p.goto(url)
    p.wait_for_function('ready')
    assert not p.locator('[data-cmd=board]').count()
    assert p.locator('#version').text_content().startswith('v8.')
    assert p.evaluate("typeof Board === 'undefined' && !actionsById.board")
    p.keyboard.press('[')
    assert not p.locator('#ranks').count()
    def tap(key):
        p.tap('[data-cmd="'+key+'"]:visible')
    tap('start')
    tap('fate-immortal')
    p.wait_for_function("mode==='run'")
    p.evaluate("G.rank={revives:0}")
    tap('pause')
    assert not p.locator('[data-cmd=board]').count()
    tap('slots')
    tap('write0')
    p.reload()
    p.wait_for_function('ready && checkpoint && slots[0]')
    tap('start')
    p.wait_for_function("mode==='run'")
    assert not errors, errors
    assert not [u for u in requests if any(x in u for x in ('/api/', 'leaderboard', '/session', 'nickname.js', 'realm.js'))], requests
    browser.close()
server.shutdown()
print('Static game and save/resume passed:', url)
