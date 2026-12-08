// YÊU CẦU (KPI): cấu hình Vite, base theo tên repo GitHub, PWA KPI-MARK:2
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const repo = process.env.GITHUB_REPOSITORY ? process.env.GITHUB_REPOSITORY.split('/')[1] : '';
const base = process.env.VITE_BASE || (repo ? `/${repo}/` : '/');

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // YÊU CẦU (KPI): biểu tượng PNG để cài lên điện thoại KPI-MARK:8
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Quản lý đầu việc',
        short_name: 'Đầu việc',
        description: 'Quản lý đầu việc và chấm điểm hiệu quả công việc cho nhóm nhỏ',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        // YÊU CẦU (KPI2): màu nền và màu chủ đề ứng dụng cài được theo xanh lá KPI2-MARK:69
        background_color: '#F0FDF4',
        theme_color: '#15803D',
        lang: 'vi',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        // YÊU CẦU (NC): không cache phản hồi API giữa các tài khoản NC-MARK:26
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
            handler: 'NetworkOnly'
          }
        ]
      }
    })
  ],
  build: { outDir: 'dist', sourcemap: false }
});
