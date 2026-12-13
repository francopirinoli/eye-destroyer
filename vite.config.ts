import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base path so dist/ runs cleanly everywhere:
  // - itch.io HTML5 embeds (subpath /html/<id>/)
  // - Electron PC desktop shell (file://.../dist/index.html)
  // - Capacitor Android APK (android_asset/public/index.html)
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    target: 'es2020',
    sourcemap: false,
    minify: 'esbuild',
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks: {
          audio: ['./src/engine/audio.ts', './src/engine/music.ts', './src/engine/music/synth.ts'],
        },
      },
    },
  },
});
