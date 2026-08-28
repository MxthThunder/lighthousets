import { defineConfig } from 'vite';
import { resolve } from 'path';
import fs from 'fs';

// Custom plugin to ensure the vendor directory is copied to dist on build
function copyVendorPlugin() {
  return {
    name: 'copy-vendor-dir',
    closeBundle() {
      const srcDir = resolve(__dirname, 'vendor');
      const destDir = resolve(__dirname, 'dist', 'vendor');
      if (fs.existsSync(srcDir)) {
        fs.cpSync(srcDir, destDir, { recursive: true });
        console.log('Successfully copied vendor assets to dist/vendor');
      }
    }
  };
}

export default defineConfig({
  base: './',
  server: {
    port: 8000,
    open: false,
    fs: {
      allow: ['.']
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html')
      }
    }
  },
  plugins: [copyVendorPlugin()]
});
