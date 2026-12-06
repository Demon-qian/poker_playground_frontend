/**
 * 数据层：认证 API + 会话/凭据持久化 + 401 恢复链路（对齐后端 docs/api.md 契约）。
 * 401 处理统一收口在本模块并通过 setAuthRecoveryHandler 注册到 http 层，
 * 组件与 hooks 不直接处理 401。
 */
import {
  ApiError,
  apiFetch,
  noteSessionReplaced,
  setAccessToken,
  setAuthRecoveryHandler,
} from './http';

export interface AuthPlayer {
  id: number;
  username: string;
  nickname: string;
}

interface AuthResponse {
  access_token: string;
  player: AuthPlayer;
}

const STORAGE_KEY = 'pp_auth';

/** 持久化凭据（游客或正式账号），JWT 过期后用它静默重登 */
export interface StoredCredentials {
  username: string;
  password: string;
  isGuest: boolean;
}

/** 当前会话 = 凭据 + token + 玩家 */
export interface AuthSession extends StoredCredentials {
  accessToken: string;
  player: AuthPlayer;
}

// ---- 会话持久化（localStorage；明文密码的 XSS 权衡见架构文档决策 2 已知代价） ----

export function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isAuthSession(parsed)) {
      // 形状不符（被篡改 / 旧版本结构）当作无会话处理并清除
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** 最小形状校验：防止畸形 JSON 被当合法会话使用 */
function isAuthSession(value: unknown): value is AuthSession {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Record<string, unknown>;
  const player = s.player as Record<string, unknown> | undefined;
  return (
    typeof s.username === 'string' &&
    typeof s.password === 'string' &&
    typeof s.isGuest === 'boolean' &&
    typeof s.accessToken === 'string' &&
    typeof player === 'object' &&
    player !== null &&
    typeof player.id === 'number' &&
    typeof player.username === 'string' &&
    typeof player.nickname === 'string'
  );
}

export function saveSession(session: AuthSession): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // 隐私模式等场景：token 仍保留在内存，本次会话可用
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

// ---- 认证 API（auth 接口跳过 401 拦截，防递归） ----

export function registerAccount(
  username: string,
  password: string,
  nickname: string,
  opts: { signal?: AbortSignal } = {},
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/auth/register', {
    method: 'POST',
    skipAuthRetry: true,
    body: JSON.stringify({ username, password, nickname }),
    signal: opts.signal,
  });
}

export function loginAccount(
  username: string,
  password: string,
  opts: { signal?: AbortSignal } = {},
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    skipAuthRetry: true,
    body: JSON.stringify({ username, password }),
    signal: opts.signal,
  });
}

function applySession(
  resp: AuthResponse,
  credentials: StoredCredentials,
): AuthSession {
  const session: AuthSession = {
    ...credentials,
    accessToken: resp.access_token,
    player: resp.player,
  };
  setAccessToken(session.accessToken);
  saveSession(session);
  noteSessionReplaced();
  return session;
}

// ---- 注销账号（2026-11-30 二期 P1；后端匿名化，记录/统计保留） ----

/** 注销当前 token 对应的账号（幂等）。
 *  skipAuthRetry：与 register/login 对齐跳过 401 恢复链路——否则注销时 token 失效
 *  会触发静默重登失败 → 自动重注册新游客 → 用新游客 token 重试 DELETE 把新游客也注销（2026-11-30 整改） */
export function deleteAccount(): Promise<{ deleted: true }> {
  return apiFetch<{ deleted: true }>('/auth/account', {
    method: 'DELETE',
    skipAuthRetry: true,
  });
}

/**
 * 使缓存的会话/引导状态失效（2026-11-30 二期 P1 整改）：注销后调用。
 * - bootstrapPromise 置空：下次 bootstrapAuth 真正重新执行（否则返回缓存的旧会话 Promise，
 *   旧 token 被再次注入，游客「重注册」实际不会发生）
 * - 内存 accessToken 置空：旧 token 不再被注入后续请求
 */
export function invalidateAuthSession(): void {
  bootstrapPromise = null;
  setAccessToken(null);
}

// ---- 手动注册 / 登录（登录注册页用；成功后覆盖本地会话，游客战绩不合并，首期接受） ----

export function loginWithCredentials(
  username: string,
  password: string,
): Promise<AuthSession> {
  const trimmed = username.trim();
  return loginAccount(trimmed, password).then((resp) =>
    applySession(resp, { username: trimmed, password, isGuest: false }),
  );
}

export function registerWithCredentials(
  username: string,
  password: string,
  nickname: string,
): Promise<AuthSession> {
  const trimmed = username.trim();
  return registerAccount(trimmed, password, nickname).then((resp) =>
    applySession(resp, { username: trimmed, password, isGuest: false }),
  );
}

// ---- 游客自动注册（决策 2：前端单边实现，零后端改动） ----

function randomPassword(): string {
  // 64 位十六进制随机密码（uuid 去连字符拼接）
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '');
}

function newGuestCredentials(): StoredCredentials {
  return {
    username: `guest_${crypto.randomUUID()}`,
    password: randomPassword(),
    isGuest: true,
  };
}

/** 注册新游客：必须生成全新的 guest_<uuid>，禁止复用旧 username（注册冲突） */
export function registerGuest(): Promise<AuthSession> {
  const credentials = newGuestCredentials();
  return registerAccount(
    credentials.username,
    credentials.password,
    '游客',
  ).then((resp) => applySession(resp, credentials));
}

// ---- 启动流程（决策 2）：有未过期 token 直接用 → 过期静默重登 → 游客失效重注册 → 无凭据注册新游客 ----

/** 解析 JWT exp（base64url payload，不验签——前端无密钥，仅用于判断是否过期）；
 *  畸形 / 缺 exp 的 token 一律视为已过期，走静默重登链路 */
function tokenExpiresAt(token: string): number {
  try {
    const [, payload] = token.split('.');
    if (!payload) return 0;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === 'number' ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

/** 静默重登：用持久化凭据换新 token；失败（含 401 凭据失效）返回 false */
async function silentRelogin(): Promise<boolean> {
  const session = loadSession();
  if (!session) return false;
  try {
    await loginAccount(session.username, session.password).then((resp) =>
      applySession(resp, {
        username: session.username,
        password: session.password,
        isGuest: session.isGuest,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

async function reRegisterGuest(): Promise<boolean> {
  // 仅游客可静默重注册；正式账号 token 失效 → 返回 false，由 http 层 emit auth:expired 引导登录页
  const session = loadSession();
  if (!session || !session.isGuest) return false;
  try {
    await registerGuest();
    return true;
  } catch {
    return false;
  }
}

/** 401 恢复链路（api 层实现，http 层按 phase 调用）：
 *  phase 1：无凭据（首访）直接注册新游客；有凭据则静默重登；
 *           重登失败时仅游客降级为重注册（正式账号返回 false → auth:expired 引导登录页）
 *  phase 2：重登成功但重试仍 401（token 立即再失效）→ 仅游客重新注册新游客（新 uuid） */
async function recoverAuth(phase: 1 | 2): Promise<boolean> {
  if (phase === 1) {
    if (!loadSession()) {
      return registerGuest().then(
        () => true,
        () => false,
      );
    }
    if (await silentRelogin()) return true;
    return reRegisterGuest();
  }
  return reRegisterGuest();
}

setAuthRecoveryHandler(recoverAuth);

/** 启动流程：返回可用会话并注入 token；无凭据时自动注册新游客。
 *  幂等：模块级缓存进行中的 bootstrap Promise——StrictMode 双调用 / retryBoot
 *  连点 / 并发启动共享同一次执行，不会重复注册多个游客账号；失败后清缓存允许重试。 */
let bootstrapPromise: Promise<AuthSession> | null = null;

export function bootstrapAuth(): Promise<AuthSession> {
  if (!bootstrapPromise) {
    bootstrapPromise = doBootstrap().catch((e: unknown) => {
      bootstrapPromise = null;
      throw e;
    });
  }
  return bootstrapPromise;
}

async function doBootstrap(): Promise<AuthSession> {
  const session = loadSession();
  if (session) {
    if (tokenExpiresAt(session.accessToken) > Date.now()) {
      setAccessToken(session.accessToken);
      return session;
    }
    // token 过期：静默重登
    if (await silentRelogin()) {
      const refreshed = loadSession();
      if (refreshed) return refreshed;
    }
    // 静默重登失败：仅游客可重注册；正式账号失效 → 引导登录
    if (session.isGuest) {
      return registerGuest();
    }
    throw new ApiError('登录已过期，请重新登录', 401);
  }
  return registerGuest();
}
