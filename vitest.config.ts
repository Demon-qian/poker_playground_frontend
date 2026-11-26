import { defineConfig } from 'vitest/config';

// 只测 hooks 与工具函数（与后端 Vitest 栈一致）；组件交互靠狗粮
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
