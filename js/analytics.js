// Analytics and error monitoring for MyPalette: ONE config object. Empty strings load nothing.
//   GA_ID       Google Analytics 4 measurement id, e.g. 'G-XXXXXXXXXX'
//   SENTRY_DSN  Sentry project DSN, e.g. 'https://<publicKey>@o0.ingest.sentry.io/0'
// Both load after the page has finished loading and the browser is idle, so they never block rendering.
// Google Consent Mode v2: ad and analytics storage default to 'denied' in the EEA, the UK and
// Switzerland until a consent banner (AdSense's consent message) updates it.
export const ANALYTICS = {
  GA_ID: '',
  SENTRY_DSN: '',
};

// EEA (EU + Iceland, Liechtenstein, Norway), UK and Switzerland, as ISO 3166-1 codes.
const CONSENT_REGIONS = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT',
  'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'];

function addScript(src, attrs = {}) {
  const s = document.createElement('script');
  s.async = true; s.src = src;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.append(s);
  return s;
}

function startGa(id) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  const denied = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' };
  window.gtag('consent', 'default', { ...denied, region: CONSENT_REGIONS, wait_for_update: 500 });
  window.gtag('consent', 'default', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
  window.gtag('set', 'ads_data_redaction', true);
  window.gtag('js', new Date());
  window.gtag('config', id);
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
}

function startSentry(dsn) {
  const key = /^https:\/\/([0-9a-f]+)@/i.exec(dsn)?.[1];
  if (!key) return;
  window.sentryOnLoad = () => window.Sentry?.init({ dsn, tracesSampleRate: 0, sendDefaultPii: false });
  addScript(`https://js.sentry-cdn.com/${key}.min.js`, { crossorigin: 'anonymous' });
}

function start() {
  try {
    if (ANALYTICS.GA_ID) startGa(ANALYTICS.GA_ID);
    if (ANALYTICS.SENTRY_DSN) startSentry(ANALYTICS.SENTRY_DSN);
  } catch (e) { console.warn('analytics did not start', e); }
}

if (typeof window !== 'undefined' && (ANALYTICS.GA_ID || ANALYTICS.SENTRY_DSN)) {
  const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 3000 }) : setTimeout(start, 1000));
  if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
}
