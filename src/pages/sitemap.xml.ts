import type { APIRoute } from 'astro';

export const prerender = true;

const SITE = 'https://www.enyaone.com';

// Every .astro page is listed automatically; add here the ones that must stay out.
const EXCLUDED = ['404'];

export const GET: APIRoute = () => {
  const urls = Object.keys(import.meta.glob('./*.astro'))
    .map((path) => path.replace('./', '').replace('.astro', ''))
    .filter((name) => !EXCLUDED.includes(name))
    .map((name) => (name === 'index' ? `${SITE}/` : `${SITE}/${name}/`))
    .sort();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join('\n')}
</urlset>
`;

  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};
