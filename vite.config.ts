import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react-swc"
import { viteSingleFile } from "vite-plugin-singlefile"
import pkg from "./package.json"

// Custom plugin to remove crossorigin attribute from style elements
function fixStyleCrossorigin(): Plugin {
  return {
    name: 'fix-style-crossorigin',
    enforce: 'post',
    generateBundle(_options, bundle) {
      // Find HTML files in the bundle
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (fileName.endsWith('.html') && chunk.type === 'asset') {
          if (typeof chunk.source === 'string') {
            // Remove crossorigin attribute from style elements
            chunk.source = chunk.source.replace(
              /<style([^>]*?)\s+crossorigin(?:="[^"]*")?([^>]*?)>/g,
              '<style$1$2>'
            );
          }
        }
      }
    },
  };
}

export default defineConfig({
  // App version for the navbar (SemVer, see AGENTS.md → Versioning).
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    viteSingleFile({
      removeViteModuleLoader: true,
      inlinePattern: [],
    }),
    fixStyleCrossorigin(),
  ],
  css: {
    postcss: './postcss.config.mjs',
    preprocessorOptions: {
      scss: {
        verbose: true,
        quietDeps: true,
      },
    },
    devSourcemap: true,
  },
  build: {
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        manualChunks: undefined,
      },
    },
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 100000000,
    cssCodeSplit: false,
    minify: "terser",
  },
  server: {
    open: true,
  },
})
