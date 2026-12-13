// Public-page metadata. The same values are baked into the prerendered HTML
// and applied again in the browser (dev server, and share-link noindex).

export const SITE_ORIGIN = 'https://gethoopstats.app';
export const OG_IMAGE_PATH = '/og-image.jpg';
export const OG_IMAGE_URL = `${SITE_ORIGIN}${OG_IMAGE_PATH}`;
export const OG_IMAGE_ALT = 'HoopStats – basketball stat tracker for parents';
export const OG_IMAGE_WIDTH = '1200';
export const OG_IMAGE_HEIGHT = '630';

// Written when Firebase reports a signed-in user. The inline script in
// index.html reads this synchronously so a returning user does not see the
// landing page. Keep the string in sync with that script.
export const SIGNED_IN_HINT_KEY = 'hs-signed-in';

export const SEO_PAGES = {
  '/': {
    title: 'HoopStats – Free Basketball Stat Tracker for Parents',
    description:
      "Track your kid's basketball stats free in any browser. Log games, see season and career averages, and share a read-only link with family and coaches.",
    canonical: `${SITE_ORIGIN}/`,
  },
  '/privacy': {
    title: 'Privacy Policy | HoopStats',
    description:
      'How HoopStats handles account, stats, and billing data. We show no ads and do not sell your personal information.',
    canonical: `${SITE_ORIGIN}/privacy`,
  },
  '/terms': {
    title: 'Terms of Service | HoopStats',
    description:
      'Terms for using HoopStats, including the free stat tracker and the $4.99 a year Gameday Pass for Quick Tap and up to 3 players.',
    canonical: `${SITE_ORIGIN}/terms`,
  },
};

function escapeText(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value) {
  return escapeText(value).replace(/"/g, '&quot;');
}

export function pageSeo(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  return SEO_PAGES[clean] || SEO_PAGES['/'];
}

/** Head tags for one public route, inserted into the built HTML. */
export function renderSeoBlock(pathname) {
  const page = pageSeo(pathname);
  const title = escapeText(page.title);
  const description = escapeAttr(page.description);
  const canonical = escapeAttr(page.canonical);
  const image = escapeAttr(OG_IMAGE_URL);
  const alt = escapeAttr(OG_IMAGE_ALT);
  return [
    `<title>${title}</title>`,
    `<link rel="canonical" href="${canonical}" />`,
    `<meta name="description" content="${description}" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="HoopStats" />',
    '<meta property="og:locale" content="en_US" />',
    `<meta property="og:title" content="${escapeAttr(page.title)}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${alt}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeAttr(page.title)}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${alt}" />`,
    `<meta name="twitter:image:width" content="${OG_IMAGE_WIDTH}" />`,
    `<meta name="twitter:image:height" content="${OG_IMAGE_HEIGHT}" />`,
  ].join('\n    ');
}

function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!content) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Keep the live document head aligned with the route (and noindex share links). */
export function applySeo(pathname, { noindex = false } = {}) {
  const page = pageSeo(pathname);
  document.title = page.title;
  upsertMeta('name', 'description', page.description);
  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', page.canonical);
  upsertMeta('property', 'og:type', 'website');
  upsertMeta('property', 'og:site_name', 'HoopStats');
  upsertMeta('property', 'og:locale', 'en_US');
  upsertMeta('property', 'og:title', page.title);
  upsertMeta('property', 'og:description', page.description);
  upsertMeta('property', 'og:url', page.canonical);
  upsertMeta('property', 'og:image', OG_IMAGE_URL);
  upsertMeta('property', 'og:image:width', OG_IMAGE_WIDTH);
  upsertMeta('property', 'og:image:height', OG_IMAGE_HEIGHT);
  upsertMeta('property', 'og:image:alt', OG_IMAGE_ALT);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', page.title);
  upsertMeta('name', 'twitter:description', page.description);
  upsertMeta('name', 'twitter:image', OG_IMAGE_URL);
  upsertMeta('name', 'twitter:image:alt', OG_IMAGE_ALT);
  upsertMeta('name', 'twitter:image:width', OG_IMAGE_WIDTH);
  upsertMeta('name', 'twitter:image:height', OG_IMAGE_HEIGHT);
  upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : '');
}
