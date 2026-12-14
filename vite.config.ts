import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import {defineConfig} from 'vite';

const here = import.meta.dirname;

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'watch-pantheon-base-ui',
        configureServer(server) {
          if (process.env.DISABLE_HMR !== 'true') {
            server.watcher.add(path.resolve(here, '../pantheon-base-ui/src'));
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(here, 'dist');
          const srcAssets = path.resolve(here, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      // Foundation (pantheon-base/frontend) sources resolve their imports from
      // this node_modules; dedupe keeps one React / Arco / i18n instance.
      dedupe: ['react', 'react-dom', '@arco-design/web-react', 'i18next', 'react-i18next', 'dayjs'],
      alias: {
        '@': path.resolve(here, '.'),
        '@pantheon/base-ui': path.resolve(here, '../pantheon-base-ui/src'),
        '@pantheon/foundation': path.resolve(here, '../pantheon-base/frontend/src'),
        react: path.resolve(here, 'node_modules/react'),
        'react-dom': path.resolve(here, 'node_modules/react-dom'),
        '@arco-design/web-react': path.resolve(here, 'node_modules/@arco-design/web-react'),
        i18next: path.resolve(here, 'node_modules/i18next'),
        'react-i18next': path.resolve(here, 'node_modules/react-i18next'),
        dayjs: path.resolve(here, 'node_modules/dayjs'),
      },
    },
    optimizeDeps: {
      entries: ['index.html', 'src/**/*.{ts,tsx}', '../pantheon-base-ui/src/**/*.{ts,tsx}'],
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        '@arco-design/web-react',
        '@arco-design/web-react/icon',
        'dayjs',
        'i18next',
        'react-i18next',
      ],
    },
    server: {
      fs: {
        allow: [path.resolve(here, '..')],
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
