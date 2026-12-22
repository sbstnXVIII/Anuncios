"""Renderiza la utilería 3D con Chromium sin cabeza. Uso: python3 render.py hat baubles ..."""
import asyncio, base64, io, json, os, subprocess, sys, time
from PIL import Image
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = '/tmp/gb2/studio/out'
ROOTS = {'/ph/': '/tmp/ph/', '/gb2/': '/tmp/gb2/'}
TYPES = {'.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream'}
# tamaño final = render / SS (antialias por sobremuestreo)
SS = {'hat': 1.6, 'baubles': 2.2, 'candy': 2, 'logo': 1.6, 'ribbon': 1.7, 'pine': 1.4, 'lantern': 1.4, 'drops': 2, 'table': 1}


async def main(jobs):
    os.makedirs(OUT, exist_ok=True)
    bundle = '/tmp/gb2/studio/studio.js'
    subprocess.run(['/tmp/build/node_modules/.bin/esbuild', os.path.join(HERE, 'studio.js'), '--bundle', '--format=iife', f'--outfile={bundle}', '--log-level=warning'],
                   check=True, env={**os.environ, 'NODE_PATH': '/tmp/build/node_modules'})
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page()
        logs = []
        pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
        pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))

        async def route(r):
            url = r.request.url.split('http://studio', 1)[1].split('?')[0]
            if url in ('/', ''):
                return await r.fulfill(body='<!doctype html><body style="margin:0"><script src="/studio.js"></script>', content_type='text/html')
            if url == '/studio.js':
                return await r.fulfill(path=bundle, content_type='text/javascript')
            for pre, base in ROOTS.items():
                if url.startswith(pre):
                    path = base + url[len(pre):]
                    if os.path.exists(path):
                        return await r.fulfill(path=path, content_type=TYPES.get(os.path.splitext(path)[1], 'application/octet-stream'))
            logs.append('404 ' + url)
            await r.fulfill(status=404, body='')

        await pg.route('http://studio/**', route)
        await pg.goto('http://studio/')
        await pg.wait_for_function('window.studioReady', timeout=60000)
        for job in jobs:
            t = time.time()
            res = await pg.evaluate('(j) => window.render(j)', job)
            for item in res['out']:
                im = Image.open(io.BytesIO(base64.b64decode(item['url'].split(',')[1]))).convert('RGBA')
                s = SS.get(job, 1)
                if s != 1:
                    im = im.convert('RGBa').resize((round(im.width / s), round(im.height / s)), Image.LANCZOS).convert('RGBA')
                im.save(f"{OUT}/{item['name']}.png")
                print(' ', item['name'], im.size, im.getbbox())
            if res.get('names'):
                print(res['names'])
            print(job, f'{time.time() - t:.1f}s', flush=True)
        for l in logs[:20]:
            print('LOG', l[:400])
        await b.close()

asyncio.run(main(sys.argv[1:]))
