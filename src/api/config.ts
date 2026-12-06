/**
 * API 基地址唯一出处：http.ts 与页面展示统一引用，禁止各自读 env（口径不一致会
 * 导致空字符串回退行为相反：|| 回退默认值，?? 保留空串）。
 */
// 类型来自 src/vite-env.d.ts 的 ImportMetaEnv 声明合并（VITE_API_BASE_URL?: string），
// 不再需要 as 断言；新增 env 变量时在该接口补声明即可获得类型
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api'
).replace(/\/+$/, '');
