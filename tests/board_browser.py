"""Run with Playwright and Chromium. All API traffic is intercepted before navigation."""
import os
import shutil
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(Path(__file__).resolve().parents[1])))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
url = base + (sys.argv[1] if len(sys.argv)>1 else '')
requests, errors, posts = [], [], []
names = ['一剑霜寒', '风起长安', '山海之间', '星落千里', '白鹿', '南山剑客', '九霄', '小小旅人']
fates = ['immortal','banner','genius','all']
status = 200
empty = False
nickname = '试剑客1001'
token = os.urandom(16).hex()


def mock(route):
    global nickname
    req = route.request
    uri = urlparse(req.url)
    path = uri.path.split('/v1/')[-1]
    params = parse_qs(uri.query)
    headers = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization,Content-Type',
               'Access-Control-Allow-Methods': 'POST,PATCH,GET,OPTIONS'}
    if req.method == 'OPTIONS':
        return route.fulfill(status=204, headers=headers)
    requests.append((path, params))
    assert token not in req.url
    if path not in ('players','leaderboard'):
        assert req.headers['authorization'] == 'Bearer ' + token
    code = 200
    if path == 'players':
        data = dict(playerId=1001,nickname=nickname,token=token)
        code = 201
    elif path == 'players/me':
        nickname = req.post_data_json['nickname']
        data = dict(nickname=nickname)
    elif path == 'runs/sync':
        posts.append(req.post_data_json)
        data = dict(accepted=True,sequence=posts[-1]['sequence'])
    else:
        assert path in ('leaderboard','leaderboard/me')
        metric = params['metric'][0]
        fate = params.get('fate',[None])[0]
        assert params['limit'] == ['100'] and (not fate or fate in fates)
        mine = path.endswith('/me')
        ranks = [126 if fate else 4] if mine else range(1,101)
        items = []
        for i in ranks:
            me = mine or (not fate and i == 4)
            items.append(dict(rank=i,playerId=1001 if me else 2000+i,
                nickname=nickname if me else names[(i-1)%len(names)] + (str(i) if i>8 else ''),
                fate=fate or fates[(i-1)%4], score=(128650-i*937 if metric=='distance' else 1500-i)))
        data = dict(metric=metric,fate=fate,items=[] if empty else items)
        code = status
    route.fulfill(status=code, headers=headers, json=data)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
    ctx = browser.new_context(has_touch=True)
    ctx.route('https://endlessroad.3kkk.cn/**', mock)
    p = ctx.new_page()
    p.set_default_timeout(12000)
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.on('console', lambda m:errors.append(m.text) if m.type=='error' and '503' not in m.text else None)
    ev, wait, until = p.evaluate, p.wait_for_timeout, p.wait_for_function
    def tap(cmd): p.tap(f'[data-cmd="{cmd}"]:visible')
    def snap(name):
        wait(240)
        p.screenshot(path='/tmp/board-'+name+'.png')
    def check_panel():
        wait(220)
        assert ev('''()=>{const r=panel.getBoundingClientRect();return r.left>=0 && r.top>=0 &&
          r.bottom<=innerHeight+1 && r.right<=innerWidth+1 && [...panel.children].every(c=>c.scrollWidth<=c.clientWidth+1)}'''),ev('panel.getBoundingClientRect()')
    p.goto(url)
    until('ready')
    for w,h in [(667,375),(844,390),(932,430),(1280,720),(1920,1080)]:
        p.set_viewport_size(dict(width=w,height=h))
        snap('home'+str(w))
        tap('board')
        p.tap('[data-filter=""]')
        until('document.querySelector(".rankList .myRank")')
        assert p.locator('.place1,.place2,.place3').count()==3
        snap(str(w))
        check_panel()
        b=p.locator('.rankList').bounding_box()
        x,y=b['x']+b['width']/2,b['y']+b['height']*.8
        cdp=ctx.new_cdp_session(p)
        for i in range(9):
            cdp.send('Input.dispatchTouchEvent',dict(type='touchStart' if not i else 'touchMove',
              touchPoints=[dict(x=x,y=y-i*b['height']*.08)]))
        cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        wait(250)
        until("document.querySelector('.rankList').scrollTop>0")
        p.tap('[data-filter=all]')
        until('document.querySelector(".rankMine").textContent.includes("126")')
        until('document.querySelector(".rankList .place1")')
        p.mouse.move(x,y)
        p.mouse.wheel(0,320)
        wait(170)
        until("document.querySelector('.rankList').scrollTop>0")
        p.keyboard.press('Escape')
        assert ev('!page && mode==="title"')
        tap('start')
        tap('fate-all')
        wait(400)
        p.keyboard.press('[')
        until('page==="board"')
        age=ev('G.age')
        check_panel()
        assert ev('mode==="pause" && G.age')==age
        p.keyboard.press('[')
        assert ev('mode==="run"')
        tap('pause')
        check_panel()
        tap('board')
        tap('back')
        assert ev('page==="pause"')
        tap('home')
        print(w,h,'touch, wheel, pause, return OK',flush=True)
        if w!=1920:
            ev('checkpoint=null;changeMode("title")')
    p.set_viewport_size(dict(width=844,height=390))
    tap('board')
    until('document.querySelector(".rankList .place1")')
    ev('''()=>{const real=fetch;window.fetch=async (url,opts)=>{
        const res=await real(url,opts);
        if(url.includes('metric=kills'))await new Promise(r=>setTimeout(r,500));
        return res;
      };
      document.querySelector('[data-metric=kills]').click();
      document.querySelector('[data-metric=distance]').click();
    }''')
    wait(900)
    assert '米' in p.inner_text('.place1')
    for metric in ('distance','bossKills','kills'):
        p.tap('[data-metric='+metric+']')
        for f in ['',*fates]:
            p.tap('[data-filter="'+f+'"]')
            until('document.querySelector(".rankList .place1")')
            assert any(k=='leaderboard' and q.get('metric')==[metric] and q.get('fate')==([f] if f else None) for k,q in requests)
    p.tap('[data-task=edit]')
    p.fill('#ranks input','雪落长安')
    p.press('#ranks input','Enter')
    until('document.querySelector(".rankProfile strong").textContent==="雪落长安"')
    p.tap('[data-task=edit]')
    p.fill('#ranks input','无名旅人')
    p.press('#ranks input','Enter')
    until('document.querySelector(".rankNotice").textContent.includes("冷却")')
    p.tap('[data-task=cancel]')
    empty=True
    p.tap('[data-task=refresh]')
    until('document.querySelector(".rankList").textContent.includes("暂无人")')
    until('document.querySelector(".rankMine").textContent.includes("尚未上榜")')
    empty=False
    status=503
    p.tap('[data-task=refresh]')
    until('document.querySelector(".rankList").textContent.includes("无法访问")')
    status=200
    ctx.set_offline(True)
    until('document.querySelector(".rankList").textContent.includes("网络未连接")')
    ctx.set_offline(False)
    until('document.querySelector(".rankList .place1")')
    p.tap('[data-task=toggle]')
    assert '已停止上传' in p.inner_text('.rankNotice')
    p.tap('[data-task=toggle]')
    tap('back')
    tap('record')
    p.keyboard.press('[')
    until('page==="board"')
    p.keyboard.press('Escape')
    assert ev('page==="record"')
    tap('back')
    p.reload()
    until('ready')
    assert sum(k=='players' for k,q in requests)==1
    assert token not in ev('localStorage.getItem(KEY)')
    assert not errors,errors
    print('15 boards, identity, rename, empty, offline and server failure OK')
    browser.close()
server.shutdown()
