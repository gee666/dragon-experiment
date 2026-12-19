import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

// Sources live in src/. `npm run build` bundles everything (three.js, CSS, code) into ONE
// self-contained HTML file, then copies it to ./index.html, the path the gallery links to.
export default defineConfig({
  root: 'src',
  publicDir: false,
  plugins: [
    viteSingleFile(),
    {
      name: 'publish-single-file',
      apply: 'build',
      closeBundle() {
        copyFileSync(here('./dist/index.html'), here('./index.html'));
        console.log('Published dist/index.html -> index.html');
      },
    },
  ],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    modulePreload: { polyfill: false },
    cssMinify: false,      // keep CSS exactly as written (the minifier rewrites colours)
  },
});
