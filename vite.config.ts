import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:6200',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:6201',
        ws: true,
        changeOrigin: true,
      },
      // useNCOGraph의 fetch('/health')가 index.html을 받아 null로 떨어지는 버그 수정
      '/health': {
        target: 'http://localhost:6200',
        changeOrigin: true,
      },
    },
  },
});
