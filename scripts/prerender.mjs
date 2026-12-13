import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const ssrOut = path.join(root, '.prerender');
const routes = ['/', '/privacy', '/terms'];

const SEO_START = '<meta name="hs:seo" content="start" />';
const SEO_END = '<meta name="hs:seo" content="end" />';
const ROOT_EMPTY = '<div id="root"></div>';

await build({
  root,
  logLevel: 'warn',
  build: {
    ssr: path.join(root, 'src/prerender.jsx'),
    outDir: ssrOut,
    emptyOutDir: true,
    rollupOptions: {
      output: { format: 'es' },
    },
  },
});

try {
  const { renderPage } = await import(pathToFileURL(path.join(ssrOut, 'prerender.js')).href);
  const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  if (!template.includes(SEO_START) || !template.includes(SEO_END)) {
    throw new Error('Built index.html is missing SEO markers. Prerender cannot inject per-route head tags.');
  }
  if (!template.includes(ROOT_EMPTY)) {
    throw new Error('Built index.html is missing an empty <div id="root"></div>.');
  }

  fs.rmSync(path.join(dist, 'privacy'), { recursive: true, force: true });
  fs.rmSync(path.join(dist, 'terms'), { recursive: true, force: true });

  for (const route of routes) {
    const { page, html, head } = await renderPage(route);
    if (!html || !html.includes('<')) {
      throw new Error(`Prerender produced empty markup for ${route}`);
    }
    const start = template.indexOf(SEO_START);
    const end = template.indexOf(SEO_END);
    let pageHtml = `${template.slice(0, start)}${head}\n    ${template.slice(end + SEO_END.length)}`;
    pageHtml = pageHtml.replace(ROOT_EMPTY, `<div id="root" data-prerender="${page}">${html}</div>`);
    if (pageHtml.includes(SEO_START) || pageHtml.includes(ROOT_EMPTY)) {
      throw new Error(`Failed to inject prerendered content for ${route}`);
    }
    // Flat HTML files, not privacy/index.html. Vite's preview fallback and
    // Vercel cleanUrls both map /privacy to privacy.html. A directory index
    // is only served at /privacy/, and /privacy itself falls through to the
    // home shell.
    const outFile = route === '/'
      ? path.join(dist, 'index.html')
      : path.join(dist, `${route.slice(1)}.html`);
    fs.writeFileSync(outFile, pageHtml);
  }
} finally {
  fs.rmSync(ssrOut, { recursive: true, force: true });
}
