"""Integration test against a disposable loopback instance, never production."""
from playwright.sync_api import sync_playwright
from shutil import which
import sys
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('chromium'),args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':844,'height':390},has_touch=True)
    p.set_default_timeout(6500)
    errors=[]
    p.on('pageerror',lambda e:(errors.append(e),print(e.stack,flush=True)))
    def tap(key):p.tap('[data-cmd="'+key+'"]:visible')
    ev,wait,until=p.evaluate,p.wait_for_timeout,p.wait_for_function
    p.goto('http://127.0.0.1:'+ (sys.argv[1] if len(sys.argv)>1 else '3749'))
    until('ready && Realm.profile')
    tap('start');tap('fate-immortal')
    until("mode==='run'")
    p.keyboard.down('ArrowRight')
    until('G.p.x>200')
    p.keyboard.up('ArrowRight')
    p.keyboard.press('c')
    until('G.p.y<0')
    p.keyboard.press('p')
    until("page==='pause'")
    wait(300)
    age=ev('G.age')
    wait(550)
    assert age==ev('G.age')
    tap('slots');tap('write0')
    until('slots[0]')
    tap('back')
    tap('board')
    until('document.querySelector(".myRank")')
    p.screenshot(path='/tmp/cloud-board.png')
    tap('back');tap('resume')
    until('G.age>'+str(age+0.5))
    p.reload();until('ready && !!checkpoint')
    tap('start');until("mode==='run'")
    assert ev('G.age')>=age
    tap('pause');tap('slots');tap('read0');tap('acceptSlot')
    until("mode==='run' && !Realm.rated")
    tap('pause');tap('slots');tap('fresh');tap('acceptSlot')
    tap('fate-all')
    until("mode==='level'",timeout=16000)
    tap('pick0');until("mode==='run' && Object.keys(G.skills).length>0")
    wait(850)
    p.screenshot(path='/tmp/cloud-play.png')
    print(ev('[G.level,G.age,G.kills,distance(),Realm.rated]'))
    assert not errors,errors
    browser.close()
