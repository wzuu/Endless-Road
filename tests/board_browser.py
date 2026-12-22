"""Run with Playwright and Chromium. Static online pages expose the leaderboard; offline bundles do not."""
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
    assert p.locator('[data-cmd=board]').count() == int(p.evaluate('!!window.ScoreCloud'))
    assert p.locator('#version').text_content().startswith('v8.')
    if p.evaluate('!!window.ScoreCloud'):
        assert p.evaluate("!!actionsById.board")
        p.keyboard.press('[')
        p.wait_for_selector('#ranks')
        p.wait_for_function("document.querySelector('.rankList').textContent.includes('暂时无法访问')")
        p.keyboard.press('Escape')
    else:
        assert not p.evaluate("!!actionsById.board")
    def tap(key):
        p.tap('[data-cmd="'+key+'"]:visible')
    switch=p.locator('#artSwitch')
    assert switch.text_content()=='像素' and not switch.locator('svg').count()
    assert p.evaluate("!PixelHD.active && renderScale===1")
    assert not [u for u in requests if '/art/real-' in u]
    # The renderer may change resolution but never the camera's logical viewport.
    viewport = p.evaluate('[W,H,B]')
    sprite = '''() => {
      const tile=document.createElement('canvas'), s=renderScale;
      tile.width=80*s;tile.height=56*s;
      const ctx=tile.getContext('2d');
      ctx.scale(s,s);
      Actors.hero(ctx,36,49,1,'idle',0,1.3,[0,11,0,11,0]);
      const data=new Uint32Array(ctx.getImageData(0,0,tile.width,tile.height).data.buffer);
      return Array.from(data);
    }'''
    normal=p.evaluate(sprite)
    tap('art-toggle')
    assert switch.text_content()=='高清'
    hd=p.evaluate(sprite)
    assert len(hd)==len(normal)*4
    assert any(hd[i]!=hd[i+1] for i in range(0,len(hd),2))
    tap('art-toggle')
    assert p.evaluate(sprite)==normal
    tap('art-toggle')
    p.wait_for_function("PixelHD.active && renderScale===2")
    assert p.evaluate('[W,H,B]')==viewport
    assert p.evaluate("world.width===W*2 && !c.imageSmoothingEnabled")
    p.evaluate("meta.artStyle='real';meta.outfit=[null,999,0,10];save()")
    p.reload()
    p.wait_for_function("ready && PixelHD.active && meta.artStyle==='hd'")
    assert switch.text_content()=='高清'
    assert p.evaluate('meta.outfit')==[0,0,0,10,0]
    p.keyboard.press('9')
    p.wait_for_selector('.atelier')
    assert p.locator('.pairs .silk').count()==8
    for i in range(5,12):
        tap('try-'+str(i))
        tap('inspect')
        assert p.locator('dialog.heroStudy').is_visible()
        p.keyboard.press('Escape')
        p.wait_for_selector('dialog.heroStudy',state='detached')
        tap('wear')
        assert p.evaluate('[meta.outfit[1],meta.outfit[3]]')==[i,i]
    for slot in (0,2,4):
        tap('fit-'+str(slot))
        tap('try-1')
        tap('inspect')
        assert p.evaluate('''slot=>{
          const cv=document.createElement('canvas');
          cv.width=184;cv.height=128;
          const ctx=cv.getContext('2d');ctx.scale(2,2);
          const look=meta.outfit.slice();look[slot]=1;
          Actors.hero(ctx,44,53,1,'idle',0,1.3,look);
          return meta.outfit[slot]===0 && cv.toDataURL()===document.querySelector('.heroStudy canvas').toDataURL();
        }''',slot)
        p.keyboard.press('Escape')
        p.wait_for_selector('dialog.heroStudy',state='detached')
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
    assert p.evaluate("""() => {
      const ctx=document.createElement('canvas').getContext('2d');
      for(const type of Object.keys(ENEMIES)) for(const pose of ['idle','windup','attack','hurt'])
        for(let i=0;i<3;i++) Actors.enemy(ctx,type,64,70,-1,pose,.4,1.2,i);
      return true;
    }""")
    p.reload()
    p.wait_for_function('ready && PixelHD.active')
    assert p.evaluate('meta.outfit')==[0,11,0,10,0]
    tap('start')
    tap('fate-immortal')
    p.wait_for_function("mode==='run'")
    p.evaluate("G.rank={revives:0}")
    tap('pause')
    assert p.locator('[data-cmd=board]').count() == int(p.evaluate('!!window.ScoreCloud'))
    tap('settings')
    assert p.locator('.artModes button').all_text_contents()==['原版像素','高清像素']
    frozen=p.evaluate('[G.age,G.stage,G.p.x,G.p.hp,W,H,B]')
    for key in ['pixel','hd','pixel']:
        tap('art-'+key)
        p.wait_for_function("PixelHD.active==="+('true' if key=='hd' else 'false'))
        assert p.evaluate('[G.age,G.stage,G.p.x,G.p.hp,W,H,B]')==frozen
    tap('back')
    tap('wardrobe')
    tap('try-7')
    tap('wear')
    assert p.evaluate('meta.outfit')==[0,7,0,7,0]
    tap('back')
    tap('slots')
    tap('write0')
    p.reload()
    p.wait_for_function('ready && checkpoint && slots[0]')
    assert p.evaluate("!PixelHD.active && meta.artStyle==='pixel' && renderScale===1")
    tap('start')
    p.wait_for_function("mode==='run'")
    assert not errors, errors
    assert not [u for u in requests if '/runs/sync' in u or '/session' in u or 'realm.js' in u], requests
    browser.close()
server.shutdown()
print('Static game and save/resume passed:', url)
