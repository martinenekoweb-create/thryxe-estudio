import { defineConfig } from 'astro/config';
import { site } from './src/config/site.ts';

export default defineConfig({
  // Canonical URLs, hreflang and the sharing image need the real domain. See src/config/site.ts.
  ...(site.url ? { site: site.url } : {}),
  i18n: {
    defaultLocale: 'es',
    locales: ['es', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  build: { inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
});
