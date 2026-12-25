// The plain HTML pages: made from the current sources, linked properly, with their own titles and enough to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const pages = ['index.html', 'about.html', 'contact.html', 'privacy.html', 'terms.html', ...readdirSync(new URL('guides/', root)).map((f) => `guides/${f}`)];
const html = Object.fromEntries([...pages, '404.html'].map((f) => [f, readFileSync(new URL(f, root), 'utf8')]));
const SITE = /SITE_URL = '([^']+)'/.exec(readFileSync(new URL('tools/set-domain.mjs', root), 'utf8'))[1];
const one = (s, re) => re.exec(s)?.[1] ?? '';

test('generated pages are up to date (node tools/build-pages.mjs)', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('tools/build-pages.mjs', root)), '--check'], { stdio: 'pipe' });
});

test('every link and file on every page exists, and so does every #anchor', () => {
  const bad = [];
  for (const [f, s] of Object.entries(html)) {
    for (const [, u] of s.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(mailto:|data:)/.test(u) || (/^https?:/.test(u) && !u.startsWith(SITE))) continue;
      const url = new URL(u, SITE + f), path = url.pathname.slice(new URL(SITE).pathname.length);
      if (!url.href.startsWith(SITE)) { bad.push(`${f}: ${u}`); continue; }
      const file = path === '' || path.endsWith('/') ? `${path}index.html` : path;
      if (!existsSync(new URL(file, root))) bad.push(`${f}: ${u}`);
      else if (/^#[^/]/.test(url.hash) && html[file] && !html[file].includes(`id="${url.hash.slice(1)}"`)) bad.push(`${f}: ${u}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('titles and descriptions are unique and fit in search results; one h1; canonical is right', () => {
  const seen = new Set();
  for (const f of pages) {
    const s = html[f], title = one(s, /<title>([^<]*)/), desc = one(s, /name="description" content="([^"]*)/);
    assert.ok(title.length >= 15 && title.length <= 65, `${f}: title is ${title.length} characters`);
    assert.ok(desc.length >= 70 && desc.length <= 160, `${f}: description is ${desc.length} characters`);
    for (const x of [title, desc]) { assert.ok(!seen.has(x), `${f}: used twice: ${x}`); seen.add(x); }
    assert.equal((s.match(/<h1[ >]/g) ?? []).length, 1, `${f}: h1`);
    assert.equal(one(s, /rel="canonical" href="([^"]*)/), SITE + f.replace(/index\.html$/, ''), f);
    const ids = [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${f}: an id is used twice`);
    for (const [, ld] of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(ld);
  }
});

test('every page has enough to read, the menu and the footer links', () => {
  for (const f of pages) {
    const s = html[f], words = one(s, /<main[^>]*>([\s\S]*)<\/main>/).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    assert.ok(words >= 200, `${f}: ${words} words`);
    for (const x of ['data-tab="train"', 'data-tab="guides"', 'about.html"', 'contact.html"', 'privacy.html"', 'terms.html"']) assert.ok(s.includes(x), `${f}: ${x}`);
  }
});

test('the sitemap lists exactly the pages', () => {
  const listed = [...readFileSync(new URL('sitemap.xml', root), 'utf8').matchAll(/<loc>([^<]+)/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed, pages.map((f) => SITE + f.replace(/index\.html$/, '')).sort());
});
