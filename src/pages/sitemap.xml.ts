import type { APIRoute } from 'astro';
import { updatedOf } from '../data/pages';

export const prerender = true;

const SITE = 'https://www.enyaone.com';

// Every .astro page is listed automatically; add here the ones that must stay out.
const EXCLUDED = ['404', 'search'];

export const GET: APIRoute = () => {
  const urls = Object.keys(import.meta.glob('./*.astro'))
    .map((path) => path.replace('./', '').replace('.astro', ''))
    .filter((name) => !EXCLUDED.includes(name))
    .map((name) => (name === 'index' ? '/' : `/${name}/`))
    .sort();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((path) => {
  const updated = updatedOf(path);
  return `  <url><loc>${SITE}${path}</loc>${updated ? `<lastmod>${updated}</lastmod>` : ''}</url>`;
}).join('\n')}
</urlset>
`;

  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};
