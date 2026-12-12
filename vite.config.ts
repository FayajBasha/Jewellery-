import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import netlify from '@netlify/vite-plugin';

const ortWasmEntry = path.resolve(
  import.meta.dirname,
  'node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'
);

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    netlify({
      edgeFunctions: { enabled: false },
      database: { enabled: false },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-motion', test: /framer-motion/ },
            { name: 'vendor-icons', test: /lucide-react/ },
          ],
        },
      },
    },
  },
  resolve: {
    alias: [
      // @imgly/background-removal overrides ort.env.wasm.wasmPaths via config.publicPath at runtime,
      // so alias onnxruntime-web to the thin ESM loader to avoid emitting an unused 23.9 MB .wasm asset.
      { find: /^onnxruntime-web(\/webgpu)?$/, replacement: ortWasmEntry },
    ],
  },
  optimizeDeps: {
    exclude: ['@imgly/background-removal', 'onnxruntime-web'],
  },
});
