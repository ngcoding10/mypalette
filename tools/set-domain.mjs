// The site's public address lives in ONE place: SITE_URL below. Every canonical, Open Graph,
// sitemap and robots URL in the repo is written from it. To move to a custom domain:
//   node tools/set-domain.mjs https://example.com/
// It rewrites the URLs in the files listed below, the root-relative paths in 404.html
// ("/mypalette/" becomes "/" on a domain of its own), and SITE_URL itself.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SITE_URL = 'https://ngcoding10.github.io/mypalette/';
const FILES = ['index.html', 'about.html', 'contact.html', 'privacy.html', 'terms.html', '404.html', 'sitemap.xml', 'robots.txt',
  ...readdirSync(new URL('../guides/', import.meta.url)).map((f) => `guides/${f}`)];

const next = process.argv[2];
if (!next || !/^https:\/\/[^/]+\/(.+\/)?$/.test(next)) {
  console.error('Usage: node tools/set-domain.mjs https://new-domain.example/   (https, ending in /)');
  process.exit(1);
}
const root = new URL('..', import.meta.url);
const oldPath = new URL(SITE_URL).pathname, newPath = new URL(next).pathname;
for (const f of FILES) {
  const p = new URL(f, root);
  let s = readFileSync(p, 'utf8');
  s = s.split(SITE_URL).join(next);
  if (f === '404.html' && oldPath !== newPath) s = s.split(`"${oldPath}`).join(`"${newPath}`);
  writeFileSync(p, s);
}
const self = fileURLToPath(import.meta.url);
writeFileSync(self, readFileSync(self, 'utf8').replace(`SITE_URL = '${SITE_URL}'`, `SITE_URL = '${next}'`));
console.log(`Site URL is now ${next}. Also update the Firebase Auth authorised domains and the App Check / API key referrers.`);
