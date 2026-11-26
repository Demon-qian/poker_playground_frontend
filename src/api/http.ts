/**
 * 数据层：统一请求封装（餐厅里“专门跟后端说话”的部门）。
 * 约定：所有网络请求只允许从 src/api/ 发出，组件与 hooks 不直接 fetch；
 * token 注入与 401 处理统一收口在本层，禁止散落到游戏 hook。
 */
import { API_BASE_URL } from './config';

/** 访问令牌存内存，由登录流程调用 setAccessToken 注入；AuthContext 落地前即为联调注入点 */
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

/** 401 恢复协议：由 auth 模块注册实现（http 不反向依赖 auth，避免循环导入）。
 *  phase 1 = 静默重登；phase 2 = 重新注册新游客；返回 true 表示已拿到新 token 可重试 */
export type AuthRecoveryHandler = (phase: 1 | 2) => Promise<boolean>;

let recoveryHandler: AuthRecoveryHandler | null = null;

export function setAuthRecoveryHandler(handler: AuthRecoveryHandler | null): void {
  recoveryHandler = handler;
}

/** auth:expired 事件：401 链路耗尽后通知 AuthContext 引导登录，hook 不直接处理 401 */
type AuthExpiredListener = () => void;
const authExpiredListeners = new Set<AuthExpiredListener>();

export function onAuthExpired(listener: AuthExpiredListener): () => void {
  authExpiredListeners.add(listener);
  return () => {
    authExpiredListeners.delete(listener);
  };
}

export function emitAuthExpired(): void {
  for (const listener of authExpiredListeners) listener();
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

/** 并发恢复 single-flight：同 phase 共享同一 Promise；跨 phase 全局串行化——
 *  phase 2（重注册）进行中时 phase 1（静默重登）排队等待其完成后再读最新会话，
 *  避免旧凭据重登把新注册会话回滚。 */
const inFlightRecovery = new Map<1 | 2, Promise<boolean>>();
let recoveryChain: Promise<unknown> = Promise.resolve();

/** 会话代次：每次会话落地（恢复成功 / 手动登录 / 注册）+1；emit 按 era 去重，
 *  防止并发下多个耗尽链路重复触发，或陈旧 401 清掉刚落地的新会话 */
let recoveryEra = 0;
let emittedEra = -1;

/** 会话被替换（登录 / 注册 / 恢复成功）时由 auth 层调用，使陈旧 emit 失效 */
export function noteSessionReplaced(): void {
  recoveryEra += 1;
}

/** 仅测试用：重置恢复链路的 era 与 in-flight 状态 */
export function resetRecoveryStateForTests(): void {
  inFlightRecovery.clear();
  recoveryChain = Promise.resolve();
  recoveryEra = 0;
  emittedEra = -1;
}

function recoverAuth(phase: 1 | 2): Promise<boolean> {
  const pending = inFlightRecovery.get(phase);
  if (pending) return pending;
  if (!recoveryHandler) return Promise.resolve(false);
  const attempt = recoveryChain
    .then(() => recoveryHandler!(phase))
    .then((ok) => {
      if (ok) recoveryEra += 1;
      return ok;
    })
    .finally(() => {
      inFlightRecovery.delete(phase);
    });
  recoveryChain = attempt.catch(() => undefined);
  inFlightRecovery.set(phase, attempt);
  return attempt;
}

/** 发送请求：每次（含重试）重建 headers，Authorization 取当前最新 token */
async function send(path: string, snapshot: RequestInit): Promise<Response> {
  const headers = new Headers(snapshot.headers);
  if (snapshot.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return fetch(joinUrl(API_BASE_URL, path), { ...snapshot, headers });
}

/** 统一请求：拼接 baseURL、注入 Bearer token、错误统一抛 ApiError（携带 statusCode）。
 *  401 链路（仅业务接口参与，计数 = 原请求 + 最多 2 次重试）：
 *  捕获 401 → 静默重登 → 重试 → 仍 401 → 重注册新游客 → 重试 → 再失败 emit auth:expired */
export async function apiFetch<T>(
  path: string,
  init: RequestInit & { skipAuthRetry?: boolean } = {},
): Promise<T> {
  const { skipAuthRetry, ...rest } = init;
  // 快照：重试时复用（headers 每次重建，body 为字符串可安全复用），重试责任不交给调用方
  const snapshot: RequestInit = { ...rest };

  let response: Response;
  try {
    response = await send(path, snapshot);
  } catch {
    throw new ApiError('网络异常，请检查后端服务是否可用', 0);
  }

  if (response.status === 401 && !skipAuthRetry) {
    for (const phase of [1, 2] as const) {
      const recovered = await recoverAuth(phase);
      if (!recovered) break;
      try {
        response = await send(path, snapshot);
      } catch {
        throw new ApiError('网络异常，请检查后端服务是否可用', 0);
      }
      if (response.status !== 401) break;
    }
    if (response.status === 401) {
      // era 未变化说明期间没有任何会话落地成功，本次耗尽只需通知一次
      if (emittedEra !== recoveryEra) {
        emittedEra = recoveryEra;
        emitAuthExpired();
      }
    }
  }

  const data = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    throw new ApiError(toMessage(data, `请求失败（${response.status}）`), response.status);
  }
  // 最小形状校验：后端契约均为 JSON 对象，非 JSON（含 204 空体）不应被当合法状态传给 UI
  if (data === null || typeof data !== 'object') {
    throw new ApiError('响应格式异常（非 JSON 对象）', response.status);
  }
  return data as T;
}
