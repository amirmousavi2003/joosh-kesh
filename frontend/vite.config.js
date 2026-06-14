// frontend/vite.config.js
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendUrl = env.VITE_BACKEND_URL || "http://backend:8000";
  
  console.log(`🔧 Backend URL: ${backendUrl}`);
  console.log(`🔧 Mode: ${mode}`);

  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      // ✅ Proxy configuration
      proxy: {
        // Proxy all /api requests to Django
        "/api": {
          target: backendUrl,
          changeOrigin: true,
          secure: false,
          // 🔥 Don't rewrite - keep the path as-is
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.error('❌ PROXY ERROR:', err.message);
              console.error('   Target:', options.target);
              console.error('   Request:', req.method, req.url);
            });
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('🔄 PROXY REQUEST:', req.method, req.url);
              console.log('   → Target:', options.target);
            });
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('✅ PROXY RESPONSE:', proxyRes.statusCode, req.url);
            });
          },
        },
        // Proxy admin for debugging
        "/admin": {
          target: backendUrl,
          changeOrigin: true,
          secure: false,
        },
        // Proxy static files
        "/static": {
          target: backendUrl,
          changeOrigin: true,
          secure: false,
        },
        "/media": {
          target: backendUrl,
          changeOrigin: true,
          secure: false,
        },
      },
      // Watch settings for Docker
      watch: {
        usePolling: true,
        interval: 1000,
      },
      // HMR for Docker
      hmr: {
        overlay: true,
      },
    },
    // Optimize dependencies
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom'],
    },
  };
});