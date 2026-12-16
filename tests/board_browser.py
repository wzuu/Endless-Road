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
    p.keyboard.press('9')
    p.wait_for_selector('.atelier')
    assert p.locator('.pairs .silk').count()==8
    for i in range(5,12):
        tap('try-'+str(i))
        tap('wear')
        assert p.evaluate('[meta.outfit[1],meta.outfit[3]]')==[i,i]
    tap('pose')
    tap('pose')
    assert '连斩' in p.locator('[data-cmd=pose]').text_content()
    tap('fit-1')
    tap('try-1')
    assert p.locator('[data-cmd=wear]').is_disabled()
    tap('fit-3')
    tap('try-10')
    tap('wear')
    assert p.evaluate('meta.outfit')==[0,11,0,10,0]
    for width,height in [(667,375),(844,390)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(250)
        assert p.evaluate("""[...document.querySelectorAll('.wardrobe button')].every(b=>{
          const r=b.getBoundingClientRect();
          return r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight;
        })""")
    assert p.evaluate("""() => {
      const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
      canvas.width=128; canvas.height=96;
      for(let i=0;i<12;i++) for(let j=0;j<12;j++) {
        for(const pose of ['idle','run','jump','fall','dash','hurt','cast','attack1','attack2','attack3']){
          Actors.hero(ctx,64,68,j%2?1:-1,pose,.42,1.3,[i%5,i,j%5,j,2]);
        }
      }
      return true;
    }""")
    p.reload()
    p.wait_for_function('ready')
    assert p.evaluate('meta.outfit')==[0,11,0,10,0]
    tap('start')
    tap('fate-immortal')
    p.wait_for_function("mode==='run'")
    p.evaluate("G.rank={revives:0}")
    tap('pause')
    assert not p.locator('[data-cmd=board]').count()
    tap('wardrobe')
    tap('try-7')
    tap('wear')
    assert p.evaluate('meta.outfit')==[0,7,0,7,0]
    tap('back')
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
