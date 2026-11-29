// Runs the page's Command Center script in a VM with tiny DOM stubs. Usage: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import os from 'node:os';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const [main, ccjs] = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const line = (start) => main.split('\n').find((l) => l.startsWith(start));
const block = (re) => main.match(re)[0];
const helpers = [block(/const LS = \{[\s\S]*?\n\};/), line('function esc('), block(/function relTime\([\s\S]*?\n}\n/)].join('\n');
// The encryption code lives in the Command Center repo (or its worktree while a branch is open).
const sealPath = ['command-center', 'command-center-wt'].map((d) => `${os.homedir()}/${d}/tools/seal.mjs`).find((f) => fs.existsSync(f));
const { seal } = await import(sealPath);

function load({ fetchImpl } = {}) {
  const els = {}, docEvents = {}, store = {};
  const el = () => ({ innerHTML: '', hidden: false, value: '', children: [], addEventListener() {}, setAttribute() {}, scrollIntoView() {} });
  const ctx = {
    console, crypto: globalThis.crypto, atob, btoa, TextEncoder, TextDecoder, Date, JSON, Math, Promise, setInterval() {}, setTimeout,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: { hidden: false, querySelectorAll: () => [], getElementById: () => null, addEventListener: (t, f) => { docEvents[t] = f; } },
    fetch: fetchImpl ?? (async () => { throw new Error('offline'); }),
  };
  ctx.$ = (s) => (els[s] ||= el());
  vm.createContext(ctx);
  vm.runInContext(`${helpers}\nconst AUTO_MS=1; let state={videos:[]}; function renderAll(){}\n${ccjs}\nglobalThis.__t={cc,ccCard,ccToday,ccLoad,LS};`, ctx);
  return { ...ctx.__t, docEvents, ctx };
}

const SNAP = (over = {}) => ({ generatedAt: '2026-11-29T05:00:00.000Z', ideas: {}, panels: [{
  id: 'raveconnects', title: 'RaveConnects', status: 'warn', kpis: [{ label: 'x', value: 1 }],
  needsMe: [{ title: 'evil link', href: 'javascript:alert(1)', panel: 'raveconnects' }],
  items: [{ title: 'q', href: 'https://www.raveconnects.com/article/a"onmouseover="alert(1)' }, { title: null }],
}], ...over });

test('snapshot hrefs: no javascript: URLs, quotes cannot break out', () => {
  const t = load(); t.cc.snap = SNAP();
  const out = t.ccCard(t.cc.snap.panels[0]) + t.ccToday();
  assert.ok(!out.includes('javascript:'), 'javascript: href rendered');
  assert.ok(!out.includes('"onmouseover'), 'quote broke out of href');
});

test('a null title does not break the card', () => {
  const t = load(); t.cc.snap = SNAP();
  assert.doesNotThrow(() => t.ccCard(t.cc.snap.panels[0]));
});

test('an older copy from the CDN does not replace newer data', async () => {
  const file = await seal(JSON.stringify(SNAP({ generatedAt: '2026-11-29T01:00:00.000Z' })), 'a-long-enough-passphrase');
  const t = load({ fetchImpl: async () => new Response(JSON.stringify(file)) });
  t.cc.snap = SNAP({ generatedAt: '2026-11-29T05:00:00.000Z' });
  await t.ccLoad('a-long-enough-passphrase');
  assert.equal(t.cc.snap.generatedAt, '2026-11-29T05:00:00.000Z');
  assert.match(t.cc.refreshErr, /older/);
});

test('coming back to the tab refreshes project data', async () => {
  let calls = 0;
  const t = load({ fetchImpl: async () => { calls++; throw new Error('offline'); } });
  t.LS.set('cc_pass', 'a-long-enough-passphrase');
  calls = 0;
  assert.equal(typeof t.docEvents.visibilitychange, 'function', 'no visibilitychange handler');
  await t.docEvents.visibilitychange();
  assert.ok(calls >= 1, 'did not refetch on resume');
});
