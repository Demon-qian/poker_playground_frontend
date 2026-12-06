/**
 * API 基地址唯一出处：http.ts 与页面展示统一引用，禁止各自读 env（口径不一致会
 * 导致空字符串回退行为相反：|| 回退默认值，?? 保留空串）。
 */
// Vite 的 ImportMetaEnv 带索引签名（值为 any），显式收窄为 string | undefined
export const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
  'http://localhost:3000/api'
).replace(/\/+$/, '');
