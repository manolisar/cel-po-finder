import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isSingleFile = process.env.SINGLEFILE === '1';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    ...(isSingleFile ? [viteSingleFile()] : []),
  ],
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    ...(isSingleFile
      ? {
          cssCodeSplit: false,
          assetsInlineLimit: 100_000_000,
        }
      : {
          rollupOptions: {
            output: {
              manualChunks: {
                xlsx: ['xlsx'],
                react: ['react', 'react-dom', 'zustand'],
              },
            },
          },
        }),
  },
});
