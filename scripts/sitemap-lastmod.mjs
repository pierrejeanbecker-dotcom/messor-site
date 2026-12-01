// Dates <lastmod> du plan de site (sitemap-0.xml).
//  - Articles : la plus récente entre « updated » (ou « date ») et le dernier commit du fichier .md
//  - Pages : dernier commit du fichier .md (ou des fichiers .astro / données qui la composent)
//  - Accueil du blog et catégories : date de l'article le plus récent de la liste
// Les dates git exigent l'historique complet (fetch-depth: 0 dans le workflow) ; sur un clone
// superficiel elles seraient toutes celles du dernier commit, on s'en passe alors.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES } from '../src/data/categories.ts';
import { UI } from '../src/data/site.ts';

const ROOT = new URL('..', import.meta.url).pathname;

const git = (...args) => {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};
const fullHistory = git('rev-parse', '--is-shallow-repository') === 'false';

// Date ISO (AAAA-MM-JJ) du dernier commit touchant ces fichiers
const gitDate = (...files) => (fullHistory ? git('log', '-1', '--format=%cs', '--', ...files) : '') || undefined;
const latest = (...dates) => dates.filter(Boolean).sort().at(-1);

const mdFiles = (dir) =>
  readdirSync(join(ROOT, dir), { recursive: true })
    .filter((f) => f.endsWith('.md'))
    .map((f) => join(dir, f));

const frontmatter = (file) => {
  const fm = readFileSync(join(ROOT, file), 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] || '';
  const get = (key) => fm.match(new RegExp(`^${key}:\\s*"?([^"\\n]*)"?`, 'm'))?.[1].trim();
  const list = fm.match(/^categories:\s*\[([^\]]*)\]/m)?.[1];
  return {
    permalink: get('permalink'),
    lang: get('lang'),
    date: get('date')?.slice(0, 10),
    updated: get('updated')?.slice(0, 10),
    category: get('category'),
    categories: list ? [...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [],
    draft: get('draft') === 'true',
  };
};

export function lastmodByPath() {
  const map = new Map();

  for (const file of mdFiles('src/content/pages')) {
    const fm = frontmatter(file);
    if (fm.permalink && !fm.draft) map.set(fm.permalink, gitDate(file));
  }

  const posts = mdFiles('src/content/posts')
    .map((file) => ({ file, ...frontmatter(file) }))
    .filter((p) => p.permalink && !p.draft);
  for (const p of posts) {
    p.lastmod = latest(p.updated || p.date, gitDate(p.file));
    map.set(p.permalink, p.lastmod);
  }

  for (const lang of ['fr', 'en']) {
    map.set(UI[lang].blog, latest(...posts.filter((p) => p.lang === lang).map((p) => p.lastmod)));
  }
  for (const cat of CATEGORIES) {
    const list = posts.filter((p) => p.category === cat.slug || p.categories.includes(cat.slug));
    map.set(cat.path, latest(...list.map((p) => p.lastmod)));
  }

  // Pages écrites directement en .astro : leur fichier et ce qui fait leur contenu
  const home = ['src/components/Home.astro', 'src/data/home.ts'];
  const about = ['src/components/About.astro', 'src/data/about.ts'];
  const contact = ['src/components/ContactPage.astro'];
  map.set('/', gitDate('src/pages/index.astro', ...home));
  map.set('/en', gitDate('src/pages/en/index.astro', ...home));
  map.set('/decouvrir-messor-2', gitDate('src/pages/decouvrir-messor-2.astro', ...about));
  map.set('/en/about-us-messor', gitDate('src/pages/en/about-us-messor.astro', ...about));
  map.set('/contactez-nous', gitDate('src/pages/contactez-nous.astro', ...contact));
  map.set('/en/contact-us', gitDate('src/pages/en/contact-us.astro', ...contact));

  return map;
}
