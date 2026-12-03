import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => {
  const platform = process.env.VITE_PLATFORM ?? 'none';
  return {
    base: './',
    define: {
      __PLATFORM__: JSON.stringify(platform),
      __VERSION__: JSON.stringify('1.0.0')
    },
    build: {
      outDir: `dist/${platform}`,
      emptyOutDir: true,
      assetsInlineLimit: 4096,
      rollupOptions: {
        output: {
          manualChunks: undefined,
          entryFileNames: 'assets/index.js',
          chunkFileNames: 'assets/[name].js',
          assetFileNames: 'assets/[name].[ext]'
        }
      }
    },
    server: {
      port: 5173,
      strictPort: true
    }
  };
});
