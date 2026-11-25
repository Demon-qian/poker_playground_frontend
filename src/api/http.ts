/**
 * 数据层：统一请求封装（餐厅里“专门跟后端说话”的部门）。
 * 约定：所有网络请求只允许从 src/api/ 发出，组件与 hooks 不直接 fetch。
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api';

/** 访问令牌存内存，由登录流程调用 setAccessToken 注入 */
let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** 统一请求：拼接 baseURL、注入 Bearer token、解析统一错误格式 { statusCode, message } */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  const response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const data = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'message' in data
        ? String((data as { message: unknown }).message)
        : `请求失败（${response.status}）`;
    throw new Error(message);
  }
  return data as T;
}
