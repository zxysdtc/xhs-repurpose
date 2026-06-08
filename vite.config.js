import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import { readFileSync } from 'fs'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': resolve(__dirname, 'src') }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        sidepanel: resolve(__dirname, 'sidepanel/index.html'),
        background: resolve(__dirname, 'src/background/index.js'),
        bilibili: resolve(__dirname, 'src/content-scripts/bilibili.js'),
        zhihu: resolve(__dirname, 'src/content-scripts/zhihu.js'),
        xiaohongshu: resolve(__dirname, 'src/content-scripts/xiaohongshu.js'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          const map = {
            background: 'background/index.js',
            bilibili: 'content-scripts/bilibili.js',
            zhihu: 'content-scripts/zhihu.js',
            xiaohongshu: 'content-scripts/xiaohongshu.js',
          }
          return map[chunkInfo.name] || 'sidepanel/[name].js'
        },
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith('.css')) return 'sidepanel/style.css'
          return 'assets/[name]-[hash][extname]'
        }
      }
    }
  }
})
