import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // 🔐 登入 API 走獨立規則：去掉 /iaibackend 前綴，
      // 因為文件上登入 API 的真實路徑是 /api/auth/google（沒有 /iaibackend）
      // 必須放在 '/iaibackend' 規則「之前」，比對才會優先吃到這條更精確的路徑
      '/iaibackend/api/auth': {
        // ✅ 已用瀏覽器 DevTools 在正式站確認，真實路徑是 /portal/backend/api/auth/google
        target: 'https://www.iai.nkust.edu.tw',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/iaibackend/, '/portal/backend'),
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq, req) => {
            console.log('[AUTH PROXY OUT]', req.method, req.url, '→', proxyReq.protocol + '//' + proxyReq.host + proxyReq.path);
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            console.log('[AUTH PROXY IN ]', req.url, '← status:', proxyRes.statusCode);
          });
        },
      },

      // ✅ 其他 API（公告等）維持原樣，不動，避免改壞已經正常的功能
      '/iaibackend': {
        target: 'https://www.iai.nkust.edu.tw',
        changeOrigin: true,
        secure: false,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq, req) => {
            console.log('[OTHER PROXY OUT]', req.method, req.url, '→', proxyReq.protocol + '//' + proxyReq.host + proxyReq.path);
          });
          proxy.on('proxyRes', (proxyRes, req) => {
            console.log('[OTHER PROXY IN ]', req.url, '← status:', proxyRes.statusCode);
          });
        },
      },
    }
  }
})