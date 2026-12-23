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
    self: { addEventListener: (k: string, f: never) => (on[k] = f), location: { origin: ORIGIN } },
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
      new Promise<boolean>((resolve) =>
        on.message({
          data: 'save-demo',
          ports: [{ postMessage: resolve }],
          waitUntil: () => {},
        }),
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

const PACK = '{"cast":[{"sprite":{"photo":"priya.webp"}},{}]}';

const site = (v: string) => ({
  '/': `home ${v} <script src="/_next/static/${v}.js"></script>`,
  '/play/demo': `demo ${v} <link href="/_next/static/css/${v}.css">`,
  '/offline': 'you are offline',
  '/api/games/demo/pack': PACK,
  '/crew/priya.webp': 'a picture',
  '/studio': 'private studio',
  [`/_next/static/${v}.js`]: `js ${v}`,
  [`/_next/static/css/${v}.css`]: '@font-face{src:url(../media/f.woff2)}',
  '/_next/static/media/f.woff2': 'font',
});

describe('the offline worker', () => {
  it('says ready once everything is saved, then plays with no signal', async () => {
    const w = worker(site('v1'));
    expect(await w.save()).toBe(true);
    expect(w.paths()).toContain('/_next/static/media/f.woff2');
    w.net.down = true;
    expect(await w.save()).toBe(true);
    expect(await w.get('/')).toContain('home v1');
    expect(await w.get('/play/demo?from=home')).toContain('demo v1');
    expect(await w.get('/_next/static/v1.js', 'no-cors')).toBe('js v1');
    expect(await w.get('/api/games/demo/pack', 'cors')).toBe(PACK);
    expect(await w.get('/crew/priya.webp', 'no-cors')).toBe('a picture');
  });

  it('is not ready while any file is missing', async () => {
    const { '/_next/static/media/f.woff2': _font, ...broken } = site('v1');
    const w = worker(broken);
    expect(await w.save()).toBe(false);
    w.net.site = site('v1');
    expect(await w.save()).toBe(true);
    w.net.down = true;
    w.store.delete(`${ORIGIN}/_next/static/v1.js`);
    expect(await w.save()).toBe(false);
  });

  it('is not ready when first opened with no signal', async () => {
    const w = worker(site('v1'));
    w.net.down = true;
    expect(await w.save()).toBe(false);
  });

  it('moves to a new version and drops the old files, or keeps the old one whole', async () => {
    const w = worker(site('v1'));
    await w.save();
    const { '/_next/static/v2.js': _js, ...broken } = site('v2');
    w.net.site = broken;
    expect(await w.save()).toBe(true);
    w.net.down = true;
    expect(await w.get('/')).toContain('home v1');
    w.net.down = false;
    w.net.site = site('v2');
    expect(await w.save()).toBe(true);
    expect(w.paths()).not.toContain('/_next/static/v1.js');
    w.net.down = true;
    expect(await w.get('/')).toContain('home v2');
  });

  it('never saves the studio or a real game', async () => {
    const w = worker(site('v1'));
    await w.save();
    expect(await w.get('/studio')).toBe('private studio');
    expect(await w.get('/api/games/a-real-game/pack', 'cors')).toBeNull();
    expect(await w.get('/api/games/a-real-game/sprites/a.webp', 'no-cors')).toBeNull();
    expect(w.paths().filter((p) => /studio|real/.test(p))).toEqual([]);
    w.net.down = true;
    expect(await w.get('/studio')).toBe('you are offline');
    expect(await w.get('/play/a-real-game')).toBe('you are offline');
  });
});
