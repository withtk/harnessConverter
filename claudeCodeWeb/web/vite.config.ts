import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// 개발 서버(5173)는 화면만 띄우고 /api 는 server.mjs(4327)로 넘긴다.
const API = `http://127.0.0.1:${process.env.PORT || 4327}`;

// 개발 중에는 실행 중인 server.mjs 페이지에서 실행별 토큰을 읽어 index.html 에 넣는다.
function ccwToken(): Plugin {
  return {
    name: 'ccw-token',
    apply: 'serve',
    async transformIndexHtml(html) {
      try {
        const page = await (await fetch(API + '/')).text();
        const token = page.match(/name="ccw-token" content="([0-9a-f]+)"/)?.[1];
        return token ? html.replace('__TOKEN__', token) : html;
      } catch {
        return html; // 서버가 꺼져 있으면 화면에서 안내
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), ccwToken()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    proxy: {
      '/api': {
        target: API,
        changeOrigin: true, // Host 를 127.0.0.1:4327 로 맞춰 서버의 Host 검사 통과
        configure: proxy => proxy.on('proxyReq', req => req.removeHeader('origin')),
      },
    },
  },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
