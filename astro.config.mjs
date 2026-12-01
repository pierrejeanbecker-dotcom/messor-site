// Configuration du site statique Messor.
// SITE_BASE permet de publier une préproduction dans un sous-dossier (ex. /nouveau-site).
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import rehypeRaw from 'rehype-raw';
import rehypeBase from './plugins/rehype-base.mjs';
import rehypeSections from './plugins/rehype-sections.mjs';
import rehypeExternal from './plugins/rehype-external.mjs';
import { lastmodByPath } from './scripts/sitemap-lastmod.mjs';

const base = process.env.SITE_BASE || '/';
const lastmods = lastmodByPath();

export default defineConfig({
  site: 'https://messor.fr',
  base,
  trailingSlash: 'never',
  // Styles intégrés dans chaque page : rien ne bloque le premier affichage (CSS ~9 Ko)
  build: { format: 'file', inlineStylesheets: 'always' },
  // Pas d'option i18n : elle associait les pages FR/EN par adresse (ex. /cold-calling ↔ /en/cold-calling),
  // en contradiction avec les hreflang de chaque page (champ « alternate »), qui font foi.
  integrations: [sitemap({
    serialize(item) {
      const path = new URL(item.url).pathname.replace(/\/$/, '') || '/';
      const lastmod = lastmods.get(path);
      if (lastmod) item.lastmod = lastmod;
      return item;
    },
  })],
  markdown: {
    rehypePlugins: [rehypeRaw, rehypeSections, rehypeExternal, [rehypeBase, { base }]],
  },
});
