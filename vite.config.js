import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Gunakan base: './' agar aman di-deploy ke GitHub Pages maupun sub-path manapun.
// Jika Anda ingin mengunci nama repository GitHub Pages secara eksplisit,
// ubah menjadi: base: '/nama-repo-anda/'
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
