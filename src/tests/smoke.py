#!/usr/bin/env python3
"""Automatic smoke tests for AETHERIA: boots the game headless and exercises every major system.
Fails (exit 1) on any failed check or any uncaught JavaScript error. Run: python3 build.py --test"""
import asyncio, os, sys, socket, subprocess, time
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHECKS = []
def check(name, ok, info=''):
    CHECKS.append((name, bool(ok), info)); print(('  PASS ' if ok else '  FAIL ') + name + (f'  ({info})' if info and not ok else ''))

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

async def main():
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port)], cwd=HERE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    errs = []
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
            pg = await b.new_page(viewport={'width': 1100, 'height': 650}); pg.set_default_timeout(240000)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("""localStorage.setItem('aeth_settings', JSON.stringify({city:'normal',cityV:2,preset:'potato',tutDone:true,touch:false}));
              localStorage.setItem('aeth_study', JSON.stringify({start:false}));
              localStorage.setItem('aeth_save', JSON.stringify({credits:500000,tutDone:true,dev:{orbital:1,blink:1},loadout:['blink','orbital',null,null]}));""")
            await pg.goto(f'http://127.0.0.1:{port}/test.html')
            ok = False
            for _ in range(100):
                await pg.wait_for_timeout(2500)
                if await pg.evaluate('!!(window.__AETH && window.__AETH.GAME)'): ok = True; break
            check('page loads', ok)
            stamp = await pg.evaluate("window.__AETH.GAME.build")
            check('build stamp set', stamp and stamp != '__BUILD__', stamp)
            await pg.evaluate("document.getElementById('playBtn').click()"); await pg.wait_for_timeout(9000)
            await pg.evaluate("(()=>{const p=document.getElementById('pause'); if(!p.classList.contains('hidden')) document.getElementById('resumeBtn').click();})()")
            A = 'window.__AETH'
            check('game starts', await pg.evaluate(f"!document.getElementById('hud').classList.contains('hidden')"))
            # contracts
            r = await pg.evaluate(f"""()=>{{const A={A}; A.genContracts(); const c0=A.G.credits; A.acceptContract(0); const had=!!A.mission; A.completeMission(); return {{had, earned:A.G.credits-c0, after:!!A.mission}}}}""")
            check('contract accept + complete', r['had'] and r['earned'] > 0 and not r['after'], r)
            # story
            r = await pg.evaluate(f"""()=>{{const A={A}; A.startStory(0); const m=A.mission; const s=m&&m.story; A.completeMission(); return {{s, story:A.G.story}}}}""")
            check('story chapter starts and completes', r['s'] == 1 and r['story'] >= 1, r)
            # hub tabs
            r = await pg.evaluate(f"""()=>{{const A={A}; const out={{}}; for (const t of ['season','shop','pets','crew','ward','ach','create','cloud']) {{ A.HUB.tab=t; A.renderHub(); out[t]=document.getElementById('hubBody').innerHTML.length; }} return out}}""")
            check('every Hub tab renders', all(v > 50 for v in r.values()), r)
            # pets + shop
            r = await pg.evaluate(f"""()=>{{const A={A}; const n=A.G.pets.length; const h=A.hatch(A.EGGS[0]); return {{ok:!!h, n:A.G.pets.length-n, eq:A.G.petEq.length}}}}""")
            check('hatch a pet', r['ok'] and r['n'] == 1 and r['eq'] >= 1, r)
            # building
            r = await pg.evaluate(f"""()=>{{const A={A}; A.camS.pitch=-0.25; A.setBuild(true); return A.BM.on}}""")
            await pg.wait_for_timeout(1200)
            r = await pg.evaluate(f"""()=>{{const A={A}; const n=A.BM.mine.length; A.doPlace(); const placed=A.BM.mine.length-n; A.camS.pitch=0; return {{placed}}}}""")
            await pg.wait_for_timeout(2500)
            r2 = await pg.evaluate(f"""()=>{{const A={A}; A.editPiece(); A.paintPiece(); const last=A.BM.mine[A.BM.mine.length-1]; const e=last&&last.pc.e; A.doRemove(); const left=A.BM.mine.length; A.setBuild(false); return {{e, left}}}}""")
            check('build: place, edit, paint, remove', r['placed'] == 1 and r2['e'] == 1 and r2['left'] == 0, {**r, **r2})
            # arenas with bots
            r = await pg.evaluate(f"""()=>{{const A={A}; A.playArenaBots(A.AR.list[0].id); const n=A.BOTS.length; const inA=!!A.AR.cur; A.leaveArena(); return {{n, inA, after:A.BOTS.length, out:!A.AR.cur}}}}""")
            check('arena vs bots join/leave', r['n'] == 5 and r['inA'] and r['after'] == 0 and r['out'], r)
            # Orbital Lance in arena
            r = await pg.evaluate(f"""()=>{{const A={A}; A.joinArena(A.AR.list[1].id); A.DV.cd.orbital=0; A.activateSlot(1); const s=A.DV.strikes[A.DV.strikes.length-1]; const y=s&&s.p.y; A.leaveArena(); return {{y}}}}""")
            check('Orbital Lance lands on the arena', r['y'] and r['y'] > 700, r)
            # sky royale
            r = await pg.evaluate(f"""()=>{{const A={A}; A.startRoyale(); const st={{on:A.RY.on, bots:A.BOTS.length, chests:A.RY.chests.length}}; return st}}""")
            await pg.wait_for_timeout(3000)
            r2 = await pg.evaluate(f"""()=>{{const A={A}; A.leaveRoyale(); return {{on:A.RY.on, bots:A.BOTS.length, chests:A.RY.chests.length}}}}""")
            check('Sky Royale start/leave', r['on'] and r['bots'] == 24 and r['chests'] > 30 and not r2['on'] and r2['bots'] == 0 and r2['chests'] == 0, {**r, **r2})
            # interiors
            r = await pg.evaluate(f"""()=>{{const A={A}; const d=A.DOORS()[0]; A.enterBuilding(d,0); return !!A.IN.active}}""")
            await pg.wait_for_timeout(1500)
            r2 = await pg.evaluate(f"""()=>{{const A={A}; A.exitBuilding(); return !!A.IN.active}}""")
            await pg.wait_for_timeout(1500)
            check('enter/exit a building', r and not await pg.evaluate(f"!!{A}.IN.active"))
            # save code round trip
            r = await pg.evaluate(f"""async()=>{{const A={A}; const c=A.G.credits; const code=await A.makeSaveCode(); const obj=await A.readSaveCode(code); A.G.credits=1; A.applySave(obj); return {{same:Math.round(A.G.credits)===Math.round(c), len:code.length}}}}""")
            check('save code round trip', r['same'], r)
            # audio engine running
            r = await pg.evaluate(f"""()=>{{const A={A}; A.AU.init(); A.sndInit(); return {{ready:A.SND.ready, step:A.SND.step}}}}""")
            await pg.wait_for_timeout(1500)
            check('music scheduler running', r['ready'] and await pg.evaluate(f"{A}.SND.step") > r['step'], r)
            # report panel
            await pg.evaluate(f"{A}.openPanel('pause')"); await pg.wait_for_timeout(300)
            await pg.evaluate("document.getElementById('reportBtn').click()"); await pg.wait_for_timeout(300)
            check('report panel opens', await pg.evaluate("document.getElementById('reportTxt').value.includes('AETHERIA build')"))
            # pilot journey: new players unlock features step by step
            await pg.evaluate(f"{A}.closePanel('pause'); {A}.closePanel('report')")
            await pg.evaluate("(()=>{const p=document.getElementById('pause'); if(!p.classList.contains('hidden')) document.getElementById('resumeBtn').click();})()")
            await pg.evaluate(f"(()=>{{const A={A}; A.G.unlocked=[]; A.G.done=0; A.S.showAll=false;}})()")
            await pg.keyboard.press('KeyB'); await pg.wait_for_timeout(400)
            locked = await pg.evaluate("document.getElementById('shop').classList.contains('hidden')")
            await pg.evaluate(f"(()=>{{const A={A}; A.G.done=1;}})()"); await pg.wait_for_timeout(1600)
            await pg.keyboard.press('KeyB'); await pg.wait_for_timeout(400)
            opened = await pg.evaluate("!document.getElementById('shop').classList.contains('hidden')")
            await pg.evaluate(f"{A}.closePanel('shop')")
            check('journey: Armory locked, then unlocks after a contract', locked and opened, {'locked': locked, 'opened': opened})
            # key remapping: move contracts (J) to ; and press ;
            await pg.evaluate(f"{A}.bindKey('KeyJ','Semicolon')"); await pg.wait_for_timeout(200)
            await pg.keyboard.press('Semicolon'); await pg.wait_for_timeout(500)
            rem = await pg.evaluate("!document.getElementById('jobs').classList.contains('hidden')")
            await pg.evaluate(f"(()=>{{const A={A}; A.closePanel('jobs'); A.S.keymap={{}}; A.bindKey('KeyJ','KeyJ');}})()")
            check('key remapping works', rem)
            check('chat filter masks bad words', await pg.evaluate(f"{A}.cleanChat('what the fuck').includes('****')"))
            await pg.evaluate(f"{A}.openPanel('access')"); await pg.wait_for_timeout(300)
            check('accessibility panel renders', await pg.evaluate("document.querySelectorAll('#accBody [data-rb]').length > 20"))
            await pg.evaluate(f"{A}.closePanel('access')")
            # living city: people walk, stores sell, talking and favors work, traffic stops for you
            r = await pg.evaluate(f"""(()=>{{const A={A}; const L=A.LC; const out=L.list.filter(w=>!w.inside&&w.st!=='vendor'); const w=out[0]; w.st='idle'; const s=[w.x,w.z]; A.lcTarget(w); for(let i=0;i<60;i++) A.lcStep(w,0.1,A.P.pos,false); return {{n:out.length, moved:Math.hypot(w.x-s[0],w.z-s[1]), kiosks:L.kiosks.length, vendors:L.list.filter(w=>w.st==='vendor').length}};}})()""")
            check('city people walk around', r['n'] > 30 and r['moved'] > 0.5 and r['kiosks'] > 0 and r['vendors'] > 0, r)
            r = await pg.evaluate(f"""(()=>{{const A={A}; A.G.credits=5000; A.lcOpenStore({{kind:'kiosk',name:'Test Kiosk'}}); const items=document.querySelectorAll('#stBody .stItem').length; A.lcBuy('snack'); A.lcBuy('flowers'); A.P.hp=10; const used=A.lcUse('snack'); const hp=A.P.hp; A.closePanel('store'); return {{items, used, hp, fl:A.G.bag.flowers}};}})()""")
            check('store: buy and use items', r['items'] >= 12 and r['used'] and r['hp'] > 10 and r['fl'] == 1, r)
            r = await pg.evaluate(f"""(()=>{{const A={A}; const w=A.LC.list.find(w=>!w.inside&&w.st!=='vendor'); A.G.favor=null; w.offer={{kind:'fetch',item:'flowers',reward:300,text:'t'}}; A.lcOpenTalk(w); const open=!document.getElementById('talk').classList.contains('hidden'); A.lcTalkAct('accept'); const acc=!!A.G.favor; const c=A.G.credits, rep=A.G.rep; A.lcTalkAct('deliver'); const r={{open, acc, done:!A.G.favor, paid:A.G.credits>c, rep:A.G.rep>rep}}; A.closePanel('talk'); return r;}})()""")
            check('talk to people and complete a favor', all(r.values()), r)
            # mobile controls: buttons follow unlocks and modes, and send the real key
            r = await pg.evaluate(f"""(async()=>{{const A={A}; A.setTouch(true); A.MB.t=0; A.mbRender(true); const vis=(id)=>!document.querySelector(`[data-id=${{id}}]`).classList.contains('hidden');
              const foot = ['fire','jump','shield','map','jobs','more'].every(vis); const sawJ=[]; const h=(e)=>sawJ.push(e.code); addEventListener('keydown',h,true);
              const b=document.querySelector('[data-id=jobs]'); b.dispatchEvent(new PointerEvent('pointerdown',{{bubbles:true,cancelable:true}})); b.dispatchEvent(new PointerEvent('pointerup',{{bubbles:true,cancelable:true}}));
              removeEventListener('keydown',h,true); const jobs=!document.getElementById('jobs').classList.contains('hidden'); A.closePanel('jobs');
              A.setBuild(true); A.mbRender(true); const build=vis('bRemove') && vis('bTurn') && !vis('car'); A.setBuild(false); A.mbRender(true); A.setTouch(false);
              return {{foot, sent: sawJ.includes('KeyJ'), jobs, build}};}})()""")
            check('mobile controls work', all(r.values()), r)
            caught = await pg.evaluate(f"{A}.ERRS.list.filter(e=>Date.now()-e.t<600000).map(e=>e.where+': '+e.msg)")
            check('no errors caught by the game', not caught, caught[:3])
            await b.close()
    finally:
        srv.terminate()
    check('no uncaught page errors', not errs, errs[:3])
    failed = [c for c in CHECKS if not c[1]]
    print(f'\n{len(CHECKS) - len(failed)}/{len(CHECKS)} checks passed')
    sys.exit(1 if failed else 0)

asyncio.run(main())
