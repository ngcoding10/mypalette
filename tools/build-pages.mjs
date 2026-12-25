// Writes the plain HTML pages that share parts, so nothing has to be copied by hand:
//   node tools/build-pages.mjs            write them
//   node tools/build-pages.mjs --check    only say which ones are out of date (npm test does this)
// - guides/*.html            from tools/guides-content.mjs (words) and js/menus.js (sample menus)
// - header and footer        of every page, copied from index.html
// - the guides block         on the home page, between the "guides:start" and "guides:end" comments
// - sitemap.xml
// Run it after editing the guides, the menus, or the header or footer in index.html.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { CUISINES, TOPICS, UPDATED } from './guides-content.mjs';
import { menuById, MENUS } from '../js/menus.js';
import { sheetHtml, sectionsOf, entryHtml, kickerOf } from '../js/menu-view.js';

const ROOT = new URL('..', import.meta.url);
const read = (f) => readFileSync(new URL(f, ROOT), 'utf8');
const SITE = /SITE_URL = '([^']+)'/.exec(read('tools/set-domain.mjs'))[1];
const BASE = new URL(SITE).pathname;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DATE = new Date(`${UPDATED}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const ALL = [...TOPICS, ...CUISINES];
const out = new Map();

// ───────── shared parts, from index.html ─────────
const HEADER = /<header class="top">[\s\S]*?<\/header>/, FOOTER = /<footer class="foot">[\s\S]*?<\/footer>/;
const index = read('index.html');
/** The home page's header or footer for a page elsewhere: `root` is the way back to the home page from there. */
const part = (re, root, tab = '') => re.exec(index)[0]
  .replace(/href="#\/"/g, `href="${root}"`)
  .replace(/href="#\//g, `href="${root}#/`)
  .replace(/href="\.\/"/g, `href="${root}"`)
  .replace(/href="((?:about|contact|privacy|terms)\.html|guides\/)"/g, (m, f) => `href="${root === './' ? '' : root}${f}"`)
  .replace(/<span class="sync"[^>]*><\/span>/, '<span class="sync"></span>')
  .replace(`data-tab="${tab}"`, `data-tab="${tab}" aria-current="page"`);

// ───────── guides ─────────
const rows = (list, cls) => `<dl class="${cls}">${list.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const paras = (list) => list.map((p) => `<p>${p}</p>`).join('\n  ');
const ALLERGEN = { peanut: 'peanut', tree_nut: 'tree nuts', dairy: 'milk', egg: 'egg', gluten: 'gluten', soy: 'soy', fish: 'fish', shellfish: 'shellfish', sesame: 'sesame' };
const join = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
const sheet = (id) => {
  const m = menuById(id);
  return sheetHtml({ name: m.name, tagline: m.tagline, kicker: kickerOf(m), style: m.style }, sectionsOf(m),
    (d) => entryHtml(d, { after: d.allergens.length ? `<p class="has">Often has ${join(d.allergens.map((a) => ALLERGEN[a]))}</p>` : '' }), { id: `m-${id}` })
    // no GF mark here: out of the app there is no warning next to it, and soy sauce often has wheat
    .replace(/<abbr class="mk" title="no gluten ingredients">[\s\S]*?<\/abbr>/g, '').replace(/<span><b>GF<\/b>[^<]*<\/span>/, '').replace(/<span class="marks"><\/span>/g, '')
    .replace(/<h2 class="sheet-name"([^>]*)>([\s\S]*?)<\/h2>/, '<h3 class="sheet-name"$1>$2</h3>')
    .replace(/<h3 class="msec-h"([^>]*)>([\s\S]*?)<\/h3>/g, '<h4 class="msec-h"$1>$2</h4>')
    .replace(/[ \t]+\n/g, '\n').replace(/\n\s*\n/g, '\n');
};
const NOTICE = '<div class="notice" role="note"><strong>Always check with the staff.</strong> This is general food knowledge, and every kitchen cooks its own way. Nothing here means a dish is safe for you, and it is not medical advice.</div>';
const chips = (list, root) => `<div class="chips linkchips">${list.map((g) => `<a class="chip" href="${root}${g.slug}.html">${g.name ?? g.title}</a>`).join('')}</div>`;

function page({ file, title, desc, h1, body, crumbs, article }) {
  const url = SITE + file.replace(/index\.html$/, '');
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }];
  if (article) ld.push({ '@context': 'https://schema.org', '@type': 'Article', headline: h1, description: desc, url, dateModified: UPDATED, image: `${SITE}assets/share.png`, publisher: { '@type': 'Organization', name: 'MyPalette', url: SITE } });
  out.set(file, `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="theme-color" content="#eef1f5" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0e121b" media="(prefers-color-scheme: dark)">
  <meta name="color-scheme" content="light dark">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${article ? 'article' : 'website'}">
  <meta property="og:site_name" content="MyPalette">
  <meta property="og:title" content="${esc(h1)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}assets/share.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
  <link rel="icon" type="image/png" sizes="32x32" href="../assets/favicon-32.png">
  <link rel="apple-touch-icon" href="../assets/apple-touch-icon.png">
  <link rel="preload" href="../assets/fonts/bricolage-grotesque-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../css/style.css">
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
  <script type="module" src="../js/analytics.js"></script>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  ${part(HEADER, '../', 'guides')}

${body}

  ${part(FOOTER, '../')}
</body>
</html>
`);
}

const CTA = `<div class="card guide-cta"><h2>Let it pick for you</h2>
    <p>Tell MyPalette what you like, practice on a few sample menus, and it will pick 3 dishes from a real one and say why. Starting is free and needs no account.</p>
    <a class="btn primary" href="../#/train">Teach it your taste</a></div>`;
const more = (g) => {
  const other = CUISINES.filter((x) => x !== g), at = CUISINES.indexOf(g);
  const near = at < 0 ? other : [...CUISINES.slice(at + 1), ...CUISINES.slice(0, at)].slice(0, 6);
  return `<h2>More menu guides</h2>
  ${chips(near, '')}
  <ul class="plainlinks">${TOPICS.filter((x) => x !== g).map((t) => `<li><a href="${t.slug}.html">${t.title}</a></li>`).join('')}<li><a href="./">All menu guides</a></li></ul>`;
};
const doc = (g, inner) => page({
  file: `guides/${g.slug}.html`, title: g.title.length > 48 ? g.title : `${g.title} · MyPalette`, desc: g.desc, h1: g.title, article: true,
  crumbs: [['MyPalette', SITE], ['Menu guides', `${SITE}guides/`], [g.name ?? g.title, `${SITE}guides/${g.slug}.html`]],
  body: `  <main class="wrap doc guide" id="main">
  <p class="eyebrow"><a href="./">Menu guides</a></p>
  <h1>${g.title}</h1>
  <p class="lead">${g.lead}</p>
  <p class="small muted">Updated ${DATE}</p>
  ${inner}
  ${CTA}
  ${more(g)}
  </main>`,
});

for (const g of CUISINES) {
  const two = g.menus.length > 1;
  doc(g, `
  <h2>How the menu works</h2>
  ${paras(g.how)}

  <h2>Words to know</h2>
  ${rows(g.words, 'words')}

  <h2>What to order first</h2>
  ${rows(g.first.map(([a, b]) => [a, b]), 'words')}

  <h2>Allergies and diets</h2>
  ${paras(g.ask)}
  ${NOTICE}

  <h2>One tip</h2>
  <p>${g.tip}</p>

  <h2>${two ? 'Two sample menus' : 'A sample menu'}, explained</h2>
  <p>${two ? 'These are two of the 26 menus' : 'This is one of the 26 menus'} you can practice on in MyPalette. The restaurant${two ? 's are' : ' is'} made up, but the dishes are ones you’ll see on real menus. “Often has” is our best guess at how a dish is usually made. A dish without that line can still contain something you’re allergic to.</p>
  ${g.menus.map(sheet).join('\n  ')}
`);
}

const HEAT = [['Not hot', 0], ['Mild', 1], ['Medium', 2], ['Hot', 3]];
const heatRows = () => rows(HEAT.map(([label, n]) => {
  const picks = MENUS.map((m) => m.dishes.filter((d) => d.heat === n && d.course === 'main').at(0)).filter(Boolean).map((d) => d.name);
  return [label, [...new Set(picks)].slice(0, 9).join(', ')];
}), 'words');
for (const g of TOPICS) {
  doc(g, `${g.sections.map((s) => `
  <h2>${s.h}</h2>
  ${paras(s.p)}${s.list ? `\n  <ul>${s.list.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}${s.table ? `\n  ${rows(s.table, 'words')}` : ''}${s.heat ? `\n  ${heatRows()}` : ''}${s.after ? `\n  ${paras(s.after)}` : ''}`).join('\n')}
  ${g.slug === 'eating-out-with-allergies' ? NOTICE : ''}
`);
}

const card = (g, text, root = '') => `<li><h3><a href="${root}${g.slug}.html">${g.name ?? g.title}</a></h3><p>${text}</p></li>`;
page({
  file: 'guides/index.html', title: 'Menu guides: what the words on a menu mean · MyPalette', h1: 'Menu guides',
  desc: 'Plain guides to restaurant menus from 16 cuisines: what the words mean, what to order first, how hot it is and what to ask about allergies.',
  crumbs: [['MyPalette', SITE], ['Menu guides', `${SITE}guides/`]],
  body: `  <main class="doc" id="main">
  <section class="band guidesband"><div class="band-in">
  <h1>Menu guides</h1>
  <p class="lead">Going somewhere new? Read the guide on the way there. Each one covers the words you’ll see, what to try first, what people with allergies should ask about, and a full sample menu with every dish explained.</p>
  <h2>For any restaurant</h2>
  <ul class="guidegrid two">${TOPICS.map((t) => card(t, t.desc)).join('')}</ul>
  <h2>By cuisine</h2>
  <ul class="guidegrid">${CUISINES.map((c) => card(c, c.lead)).join('')}</ul>
  <h2>About these guides</h2>
  <p>They’re general food knowledge in plain words, not reviews, and no restaurant is behind them. Dishes change from region to region and from cook to cook, so yours may look different. Found a mistake? Tell us on the <a href="../contact.html">contact page</a> and we’ll fix it.</p>
  </div></section>
  </main>`,
});

// ───────── header and footer of the other pages ─────────
for (const f of ['about.html', 'contact.html', 'privacy.html', 'terms.html', '404.html']) {
  const root = f === '404.html' ? BASE : './';
  out.set(f, read(f).replace(HEADER, () => part(HEADER, root)).replace(FOOTER, () => part(FOOTER, root)));
}

// ───────── the guides on the home page ─────────
out.set('index.html', index.replace(/(<!-- guides:start[^>]*-->)[\s\S]*?(<!-- guides:end -->)/, (m, a, b) => `${a}
          ${chips(CUISINES, 'guides/')}
          <ul class="plainlinks">${TOPICS.map((t) => `<li><a href="guides/${t.slug}.html">${t.title}</a></li>`).join('')}<li><a href="guides/">All menu guides</a></li></ul>
          ${b}`));

// ───────── sitemap ─────────
const urls = ['', 'guides/', ...ALL.map((g) => `guides/${g.slug}.html`), 'about.html', 'contact.html', 'privacy.html', 'terms.html'];
out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${UPDATED}</lastmod></url>`).join('\n')}
</urlset>
`);

const stale = [...out].filter(([f, s]) => !existsSync(new URL(f, ROOT)) || read(f) !== s).map(([f]) => f);
if (process.argv.includes('--check')) {
  if (stale.length) { console.error(`Out of date: ${stale.join(', ')}. Run: node tools/build-pages.mjs`); process.exit(1); }
  console.log(`${out.size} pages are up to date.`);
} else {
  mkdirSync(new URL('guides/', ROOT), { recursive: true });
  for (const f of stale) writeFileSync(new URL(f, ROOT), out.get(f));
  console.log(`${stale.length} of ${out.size} files written.`);
}
