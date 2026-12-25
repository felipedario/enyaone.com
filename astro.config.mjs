import { defineConfig } from 'astro/config';

import partytown from '@astrojs/partytown';

import critters from 'astro-critters';

import publicWebp from './src/integrations/public-webp.mjs';

export default defineConfig({
  build: {
    format: 'directory'
  },

  integrations: [partytown({
      config: {
        forward: ['dataLayer.push'],
      },
    }),
    // Inlines the above-the-fold ("critical") CSS directly into each
    // prerendered page's <head> and switches the rest of the shared
    // stylesheet to load asynchronously (preload + swap), so the CSS
    // bundle no longer blocks first render (~990ms per PageSpeed Insights).
    critters(),
    // Depois do critters, para alcançar também o CSS embutido nas páginas.
    publicWebp(),
  ],

  image: {
    service: { entrypoint: './src/lib/image-service.ts' },
  },

  vite: {
    build: {
      // Keeps small font files out of the CSS (it is inlined in every page):
      // as separate files they are cached and only downloaded when needed.
      assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
    },
  },
});