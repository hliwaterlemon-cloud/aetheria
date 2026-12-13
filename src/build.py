#!/usr/bin/env python3
"""Build AETHERIA from its source modules.

  python3 build.py           build + syntax/duplicate checks
  python3 build.py --test    also run the automatic smoke tests (needs Playwright + a local web server)

Outputs:
  aetheria.html        single-file version (three.js + PeerJS from a CDN) — the Claude artifact
  netlify_index.html   uses ./vendor/ + ./config.js — copied to Netlify and to the Render repo's public/index.html
  test.html            uses local node_modules — for the automatic tests
"""
import os, re, sys, subprocess, tempfile, datetime, hashlib

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
# load order matters: later modules extend earlier ones
MODULES = [f'js{i}.js' for i in range(1, 27)]

def fail(msg):
    print('BUILD FAILED:', msg); sys.exit(1)

src = {m: open(m, encoding='utf-8').read() for m in MODULES}
js = '\n'.join(src[m] for m in MODULES)

# 1) duplicate top-level names across modules (the most common way new code breaks old code)
decl = re.compile(r'^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)', re.M)
seen = {}
for m in MODULES:
    for name in decl.findall(src[m]):
        if name in seen and seen[name] != m:
            fail(f'"{name}" is declared in both {seen[name]} and {m} — rename one of them')
        seen.setdefault(name, m)

stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M') + '-' + hashlib.sha1(js.encode()).hexdigest()[:6]
js = js.replace("'__BUILD__'", f"'{stamp}'")
shell = open('shell.html', encoding='utf-8').read()
out = shell.replace('/*__GAME__*/', js)

# 2) syntax check of the whole game module with Node
with tempfile.NamedTemporaryFile('w', suffix='.mjs', delete=False, encoding='utf-8') as f:
    f.write(js); tmp = f.name
r = subprocess.run(['node', '--check', tmp], capture_output=True, text=True)
os.unlink(tmp)
if r.returncode:
    fail('JavaScript syntax error:\n' + (r.stderr or r.stdout)[-1500:])

art = out.replace('__PEERJS__', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js')
open('aetheria.html', 'w', encoding='utf-8').write(art)
test = out.replace('__PEERJS__', '/test/node_modules/peerjs/dist/peerjs.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/', '/test/node_modules/three/')
open('test.html', 'w', encoding='utf-8').write(test)
net = out.replace('<script src="__PEERJS__"></script>', '<script src="./config.js"></script>\n<script src="./vendor/peerjs.min.js"></script>').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/', './vendor/three/')
open('netlify_index.html', 'w', encoding='utf-8').write(net)
# inside the GitHub repo (src/ next to public/), also update the page Render serves
pub = os.path.join(HERE, '..', 'public', 'index.html')
if os.path.isdir(os.path.dirname(pub)) and os.path.exists(os.path.join(HERE, '..', 'server.js')):
    open(pub, 'w', encoding='utf-8').write(net); print('updated ../public/index.html')
    cf = os.path.join(HERE, '..', 'cf-public', 'index.html')
    if os.path.isdir(os.path.dirname(cf)): open(cf, 'w', encoding='utf-8').write(net); print('updated ../cf-public/index.html (Cloudflare)')
print(f'built {stamp} · {len(art):,} bytes · {len(MODULES)} modules · checks passed')

if '--test' in sys.argv:
    r = subprocess.run([sys.executable, os.path.join(HERE, 'tests', 'smoke.py')])
    if r.returncode: fail('smoke tests failed')
    print('smoke tests passed')
