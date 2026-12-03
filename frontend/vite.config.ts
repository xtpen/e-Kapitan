import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';

/*
 * Code splitting. Screens are lazy-loaded in App.tsx; this groups them into one chunk per area so a
 * guest downloads only the guest pages, a resident only the resident portal, and so on.
 * Files the app needs at startup (nav configs, publicNav, guest/access, the resident kit that the
 * welcome page's legal sheet uses, and small helpers App.tsx imports directly) must stay out of these groups, or their whole group would load
 * at startup too. Guests use the resident app, so guest pages share the resident chunk.
 */
const STARTUP_FILES = /components\/(resident\/residentNav|resident\/useResidentActivity|resident\/kit|resident\/GuidedTour|resident\/AccountNotReady|resident\/hallVisits|admin\/accountsStore|admin\/adminNav|admin\/adminNotices|public\/publicNav|guest\/access)\./;
const AREA_CHUNKS: [RegExp, string][] = [
  [/components\/(resident|guest)\//, 'area-resident'],
  [/components\/admin\//, 'area-admin'],
  [/components\/official\//, 'area-shared'],
  [/components\/shared\/OfficialDocumentTemplate\./, 'certificate'],
  [/components\/shared\//, 'area-shared'],
];

const manualChunks = (rawId: string) => {
  const id = rawId.split(path.sep).join('/');
  if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react';
  if (/node_modules\/(motion|framer-motion|motion-dom|motion-utils)\//.test(id)) return 'vendor-motion';
  if (/node_modules\/lucide-react\//.test(id)) return 'vendor-icons';
  if (/node_modules\/@supabase\//.test(id)) return 'vendor-supabase';
  // Everything else in src (context, data, ui, shells, login) is startup code. Naming it explicitly
  // stops Rollup from tucking it into an area chunk, which would make that area load at startup.
  if (!id.includes('/src/')) return undefined;
  if (STARTUP_FILES.test(id)) return 'app-core';
  return AREA_CHUNKS.find(([re]) => re.test(id))?.[1] ?? 'app-core';
};

/** Shown in Settings → Developer → App info. */
const VERSION = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version as string;

/**
 * Link previews (Facebook, Messenger, X) need absolute addresses. With VITE_SITE_URL set
 * (e.g. https://ekapitan.example.ph), this turns the root-relative share-picture paths in
 * index.html into full addresses and adds og:url. Without it, index.html is left as is.
 */
const sharePreview = (siteUrl: string): Plugin => ({
  name: 'share-preview',
  transformIndexHtml(html) {
    if (!siteUrl) return html;
    const escaped = siteUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return html
      .replace(/(<meta\s+(?:property|name)="(?:og:image|twitter:image)"\s+content=")\/(?!\/)/g, `$1${escaped}/`)
      .replace(/(\s*)(<meta property="og:type")/, `$1<meta property="og:url" content="${escaped}/" />$1$2`);
  },
});

export default defineConfig(({mode}) => {
  const siteUrl = (loadEnv(mode, process.cwd(), '').VITE_SITE_URL ?? '').trim().replace(/\/+$/, '');
  return {
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(VERSION),
      'import.meta.env.VITE_BUILD_TIME': JSON.stringify(new Date().toISOString()),
    },
    plugins: [react(), tailwindcss(), sharePreview(siteUrl)],
    build: {
      rollupOptions: { output: { manualChunks } },
    },
    server: {
      // Set DISABLE_HMR=true to turn off live reload and file watching.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true
        }
      }
    },
  };
});
