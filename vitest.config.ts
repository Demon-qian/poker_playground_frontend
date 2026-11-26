import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// 单测为主：hooks 与工具函数（mock src/api/）；页面接入后补少量关键流程组件级测试；
// 跨层链路（如 401 重登）在 api 层用 stub fetch 测，端到端靠狗粮/联调。
// alias 与 vite.config 保持单一出处，避免两处口径漂移
export default defineConfig({
  resolve: {
    alias: viteConfig.resolve?.alias ?? {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
