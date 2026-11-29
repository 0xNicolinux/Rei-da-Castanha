"""Teste de fumaça do jogo: abre cada fase num Chrome headless, joga alguns segundos e falha se aparecer
qualquer erro de JavaScript, recurso 404 ou se a fase não chegar ao estado 'playing'.

Uso:  python3 tests/integration/smoke.py [--shots pasta]
Precisa de: playwright (pip) e um Chrome em /usr/bin/google-chrome (ou CHROME=caminho).
O servidor HTTP local é aberto pelo próprio teste, na raiz do repositório.
"""
import asyncio, os, sys, threading, functools, http.server, socketserver
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
SHOTS = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
STAGES = int(os.environ.get('STAGES', '5'))
ARGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=ROOT)
    s = socketserver.ThreadingTCPServer(('127.0.0.1', 0), h); s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, s.server_address[1]


async def play_stage(browser, port, stage, mobile):
    ctx = await browser.new_context(viewport={'width': 844, 'height': 390} if mobile else {'width': 1280, 'height': 720},
                                    has_touch=mobile, is_mobile=mobile)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
    pg.on('response', lambda r: errs.append(f'HTTP {r.status}: {r.url}') if r.status >= 400 else None)
    await pg.goto(f'http://127.0.0.1:{port}/jogo/index.html?autostart=1&stage={stage}')
    await pg.wait_for_function('window.__rc && window.__rc.G.state === "playing"', timeout=60000)
    # joga: corre para a direita, pula, bate, rola, desce
    for code, ms in (('KeyD', 900), ('Space', 120), ('KeyD', 600), ('KeyJ', 100), ('KeyJ', 100), ('ShiftLeft', 150), ('KeyS', 150)):
        await pg.evaluate(f"window.__rc.keys.add('{code}'); window.__rc.player && (window.__rc.player.atkBuf = '{code}'==='KeyJ' ? 0.14 : window.__rc.player.atkBuf)")
        await pg.wait_for_timeout(ms)
        await pg.evaluate(f"window.__rc.keys.delete('{code}')")
    await pg.wait_for_timeout(800)
    state = await pg.evaluate('window.__rc.G.state')
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        await pg.screenshot(path=os.path.join(SHOTS, f'fase{stage + 1}{"-mobile" if mobile else ""}.png'))
    await ctx.close()
    return state, errs


async def main():
    srv, port = serve(); fails = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=ARGS)
        for stage in range(STAGES):
            for mobile in (False, True):
                state, errs = await play_stage(b, port, stage, mobile)
                ok = not errs and state in ('playing', 'dead', 'dialogue', 'paused', 'won', 'clear')
                fails += not ok
                print(f'{"OK  " if ok else "FAIL"} fase {stage + 1} {"mobile" if mobile else "desktop"} estado={state}')
                for e in errs[:8]: print('     ', e[:220])
        await b.close()
    srv.shutdown()
    print('FALHOU' if fails else 'TUDO OK', f'({fails} falhas)')
    sys.exit(1 if fails else 0)


asyncio.run(main())
