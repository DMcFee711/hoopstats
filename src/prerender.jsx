import { renderToString } from 'react-dom/server';
import LandingPage from './components/LandingPage.jsx';
import LegalPages from './components/LegalPages.jsx';
import { renderSeoBlock } from './lib/seo.js';

const ROUTES = {
  '/': { page: 'home', render: () => <LandingPage /> },
  '/privacy': { page: 'privacy', render: () => <LegalPages path="/privacy" /> },
  '/terms': { page: 'terms', render: () => <LegalPages path="/terms" /> },
};

export function renderPage(pathname) {
  const route = ROUTES[pathname];
  if (!route) throw new Error(`No prerender route for ${pathname}`);
  return {
    page: route.page,
    html: renderToString(route.render()),
    head: renderSeoBlock(pathname),
  };
}
