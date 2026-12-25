import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

/**
 * base 路径说明：
 * - 默认 './'（相对路径）。配合 hash 路由，可同时用于
 *   GitHub Pages 项目仓库（https://<owner>.github.io/<repo>/）与自定义域名。
 * - 如需绝对路径，可通过环境变量 BASE_PATH 指定，例如 BASE_PATH=/China-Food-Safety-Watch/
 *   GitHub Actions 部署时会自动使用 actions/configure-pages 输出的 base_path。
 */
function resolveBase(): string {
  const raw = (process.env.BASE_PATH ?? '').trim()
  if (raw === '') return './'
  return raw.endsWith('/') ? raw : `${raw}/`
}

export default defineConfig({
  base: resolveBase(),
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2019',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          echarts: ['echarts/core', 'echarts/charts', 'echarts/components', 'echarts/renderers'],
        },
      },
    },
  },
})
