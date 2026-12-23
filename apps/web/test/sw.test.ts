import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://crewquest.test';
const abs = (url: string | { url: string }) =>
  new URL(typeof url === 'string' ? url : url.url, ORIGIN).href;

/** Runs the real worker against a pretend site and an in-memory cache. */
function worker(site: Record<string, string>) {
  const store = new Map<string, Response>();
  const cache = {
    match: async (url: string) => store.get(abs(url))?.clone(),
    put: async (url: string, res: Response) => void store.set(abs(url), res),
    keys: async () => [...store.keys()].map((url) => ({ url })),
    delete: async (req: { url: string }) => store.delete(req.url),
  };
  const on: Record<string, (event: unknown) => void> = {};
  const net = { site, down: false };
  runInNewContext(source, {
    self: {
      addEventListener: (k: string, f: never) => (on[k] = f),
      skipWaiting: () => {},
      location: { origin: ORIGIN },
    },
    caches: { open: async () => cache },
    fetch: async (req: string | { url: string }) => {
      if (net.down) throw new TypeError('offline');
      const { pathname } = new URL(abs(req));
      const body = net.site[pathname];
      return new Response(body ?? 'missing', { status: body === undefined ? 404 : 200 });
    },
    URL,
    Response,
    setTimeout,
  });
  return {
    net,
    store,
    paths: () => [...store.keys()].map((u) => u.slice(ORIGIN.length)).sort(),
    save: () =>
      new Promise<void>((resolve, reject) =>
        on.message({
          data: 'save',
          waitUntil: (work: Promise<void>) => work.then(resolve, reject),
        }),
      ),
    install: () =>
      new Promise<void>((resolve, reject) =>
        on.install({ waitUntil: (work: Promise<void>) => work.then(resolve, reject) }),
      ),
    /** What the worker answers a request with, or null when it stays out of the way. */
    get: async (path: string, mode = 'navigate') => {
      let answer: Promise<Response> | null = null;
      on.fetch({
        request: { url: abs(path), method: 'GET', mode },
        respondWith: (r: Promise<Response>) => (answer = r),
      });
      return answer && (await (answer as Promise<Response>)).text();
    },
  };
}

const site = (v: string) => ({
  '/': `home ${v} <script src="/_next/static/${v}.js"></script>`,
  '/offline': `you are offline <link href="/_next/static/css/${v}.css">`,
  '/studio': 'private studio',
  [`/_next/static/${v}.js`]: `js ${v}`,
  [`/_next/static/css/${v}.css`]: '@font-face{src:url(../media/f.woff2)}',
  '/_next/static/media/f.woff2': 'font',
});

describe('the offline worker', () => {
  it('opens the home screen and the offline page with no signal', async () => {
    const w = worker(site('v1'));
    await w.save();
    w.net.down = true;
    await w.save();
    expect(await w.get('/?from=icon')).toContain('home v1');
    expect(await w.get('/studio')).toContain('you are offline');
    expect(await w.get('/_next/static/v1.js', 'no-cors')).toBe('js v1');
    expect(await w.get('/_next/static/media/f.woff2', 'no-cors')).toBe('font');
  });

  it('moves to a new version and drops the old files, or keeps the old one whole', async () => {
    const w = worker(site('v1'));
    await w.save();
    const { '/_next/static/v2.js': _js, ...broken } = site('v2');
    w.net.site = broken;
    await w.save();
    w.net.down = true;
    expect(await w.get('/')).toContain('home v1');
    expect(await w.get('/_next/static/v1.js', 'no-cors')).toBe('js v1');
    w.net.down = false;
    w.net.site = site('v2');
    await w.save();
    expect(w.paths()).not.toContain('/_next/static/v1.js');
    w.net.down = true;
    expect(await w.get('/')).toContain('home v2');
  });

  it('clears out the demo game that older versions saved, as soon as it installs', async () => {
    const w = worker(site('v2'));
    const old = ['/play/demo', '/api/games/demo/pack', '/crew/priya.webp', '/saved-files.json'];
    for (const path of old) w.store.set(ORIGIN + path, new Response('old'));
    await w.install();
    expect(w.paths()).toEqual(
      Object.keys(site('v2'))
        .filter((p) => p !== '/studio')
        .sort(),
    );
  });

  it('never saves the studio or a game', async () => {
    const w = worker(site('v1'));
    await w.save();
    expect(await w.get('/studio')).toBe('private studio');
    expect(await w.get('/api/games/a-real-game/pack', 'cors')).toBeNull();
    expect(await w.get('/api/games/a-real-game/sprites/a.webp', 'no-cors')).toBeNull();
    expect(w.paths().filter((p) => /studio|play|api/.test(p))).toEqual([]);
    w.net.down = true;
    expect(await w.get('/play/a-real-game')).toContain('you are offline');
  });
});
