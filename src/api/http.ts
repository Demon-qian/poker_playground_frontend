/**
 * 数据层：统一请求封装（餐厅里“专门跟后端说话”的部门）。
 * 约定：所有网络请求只允许从 src/api/ 发出，组件与 hooks 不直接 fetch。
 */

const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api'
).replace(/\/+$/, '');

/** 访问令牌存内存，由登录流程调用 setAccessToken 注入 */
let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** 统一错误类型：HTTP 非 2xx 或网络异常均抛此错误；status 为 0 表示网络层失败（未到达后端） */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** 对接 /api 前缀的路径拼接：两侧斜杠 trim，避免 path 以 / 开头丢掉 /api 前缀或产生 // */
function joinUrl(base: string, path: string): string {
  return `${base}/${path.replace(/^\/+|\/+$/g, '')}`;
}

/** 后端错误响应的 message 可能是 string 或 string[]，统一拼成可读文本 */
function toMessage(data: unknown, fallback: string): string {
  if (typeof data === 'object' && data !== null && 'message' in data) {
    const message = (data as { message: unknown }).message;
    if (Array.isArray(message)) {
      const text = message.map(String).join('；');
      if (text) return text;
    } else if (typeof message === 'string' && message) {
      return message;
    }
  }
  return fallback;
}

/** 统一请求：拼接 baseURL、注入 Bearer token、错误统一抛 ApiError（携带 statusCode） */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  let response: Response;
  try {
    response = await fetch(joinUrl(BASE_URL, path), { ...init, headers });
  } catch {
    throw new ApiError('网络异常，请检查后端服务是否可用', 0);
  }
  const data = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    throw new ApiError(toMessage(data, `请求失败（${response.status}）`), response.status);
  }
  return data as T;
}
