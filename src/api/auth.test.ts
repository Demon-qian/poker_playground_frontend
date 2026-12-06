import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  apiFetch,
  onAuthExpired,
  resetRecoveryStateForTests,
  setAccessToken,
} from './http';
import {
  bootstrapAuth,
  clearSession,
  deleteAccount,
  invalidateAuthSession,
  loadSession,
  saveSession,
} from './auth';
import type { AuthSession } from './auth';

/** 轻量 response 桩：不依赖全局 Response */
function fakeResponse(body: unknown, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    json: async () => body,
  };
}

const playerOf = (username: string) => ({ id: 1, username, nickname: '游客' });

/** 请求体 JSON 解析辅助 */
function bodyOf(call: unknown[]): Record<string, unknown> {
  const init = call[1] as RequestInit;
  return JSON.parse(init.body as string) as Record<string, unknown>;
}

function authHeaderOf(call: unknown[]): string | null {
  const init = call[1] as RequestInit;
  return (init.headers as Headers).get('Authorization');
}

function presetSession(overrides: Partial<AuthSession> = {}): AuthSession {
  const session: AuthSession = {
    username: 'guest_old',
    password: 'pw-old',
    isGuest: true,
    accessToken: 'stale-token',
    player: { id: 7, username: 'guest_old', nickname: '游客' },
    ...overrides,
  };
  saveSession(session);
  return session;
}

describe('401 恢复链路（api 层收口）', () => {
  const authExpired = vi.fn();
  let offExpired: () => void = () => {};

  beforeEach(() => {
    localStorage.clear();
    setAccessToken(null);
    resetRecoveryStateForTests();
    authExpired.mockClear();
    offExpired = onAuthExpired(authExpired);
  });
  afterEach(() => {
    offExpired();
    vi.unstubAllGlobals();
  });

  /** 按调用序返回响应的 fetch 桩；响应耗尽再收到请求视为测试预期外的多余调用，直接失败 */
  function stubFetch(responses: Array<ReturnType<typeof fakeResponse>>) {
    const fetchMock = vi.fn().mockImplementation(() => {
      const response = responses.shift();
      if (!response) {
        return Promise.reject(new Error('mock 响应已耗尽：出现了预期外的请求'));
      }
      return Promise.resolve(response);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('无凭据首访 401 → 直接注册新游客 → 重试成功且携带新 token', async () => {
    const fetchMock = stubFetch([
      fakeResponse(
        { statusCode: 401, message: '未登录' },
        { ok: false, status: 401 },
      ),
      fakeResponse({
        access_token: 'guest-token',
        player: playerOf('guest_new'),
      }),
      fakeResponse({ sessionId: 's-1' }),
    ]);
    const result = await apiFetch<{ sessionId: string }>(
      '/blackjack/sessions',
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    );
    expect(result.sessionId).toBe('s-1');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // 第二次调用是注册：用户名是新 guest_<uuid>，未复用旧凭据
    expect(String(bodyOf(fetchMock.mock.calls[1]).username)).toMatch(/^guest_/);
    expect(bodyOf(fetchMock.mock.calls[1]).nickname).toBe('游客');
    // 重试请求携带注册后的新 token
    expect(authHeaderOf(fetchMock.mock.calls[2])).toBe('Bearer guest-token');
    // 本地会话已持久化
    expect(loadSession()?.accessToken).toBe('guest-token');
    expect(authExpired).not.toHaveBeenCalled();
  });

  it('有凭据 401 → 静默重登成功 → 重试携带刷新后的 token', async () => {
    presetSession();
    const fetchMock = stubFetch([
      fakeResponse(
        { statusCode: 401, message: 'token 过期' },
        { ok: false, status: 401 },
      ),
      fakeResponse({
        access_token: 'fresh-token',
        player: playerOf('guest_old'),
      }),
      fakeResponse({ sessionId: 's-1' }),
    ]);
    await apiFetch('/blackjack/sessions', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // 第二次调用是登录：用的是持久化的旧凭据
    expect(bodyOf(fetchMock.mock.calls[1])).toMatchObject({
      username: 'guest_old',
      password: 'pw-old',
    });
    expect(authHeaderOf(fetchMock.mock.calls[2])).toBe('Bearer fresh-token');
    expect(authExpired).not.toHaveBeenCalled();
  });

  it('游客凭据失效 → 重登 401 → 重注册全新游客（新 uuid）→ 重试成功', async () => {
    presetSession({ username: 'guest_old' });
    const fetchMock = stubFetch([
      fakeResponse(
        { statusCode: 401, message: 'token 过期' },
        { ok: false, status: 401 },
      ),
      fakeResponse(
        { statusCode: 401, message: '凭据失效' },
        { ok: false, status: 401 },
      ),
      fakeResponse({
        access_token: 'reborn-token',
        player: playerOf('guest_reborn'),
      }),
      fakeResponse({ sessionId: 's-1' }),
    ]);
    await apiFetch('/blackjack/sessions', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const newUsername = String(bodyOf(fetchMock.mock.calls[2]).username);
    expect(newUsername).toMatch(/^guest_/);
    expect(newUsername).not.toBe('guest_old');
    expect(authHeaderOf(fetchMock.mock.calls[3])).toBe('Bearer reborn-token');
  });

  it('正式账号凭据失效 → 不重注册，emit auth:expired 并抛 401', async () => {
    presetSession({ isGuest: false, username: 'alice', password: 'secret' });
    const fetchMock = stubFetch([
      fakeResponse(
        { statusCode: 401, message: 'token 过期' },
        { ok: false, status: 401 },
      ),
      fakeResponse(
        { statusCode: 401, message: '凭据失效' },
        { ok: false, status: 401 },
      ),
    ]);
    const err = await apiFetch('/blackjack/sessions', {
      method: 'POST',
      body: JSON.stringify({}),
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    // 正式账号不得静默换成游客：只有业务请求 + 一次重登，无 register 调用
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain('/auth/login');
    expect(authExpired).toHaveBeenCalledTimes(1);
  });

  it('auth 接口自身 401 跳过拦截（防递归）', async () => {
    const fetchMock = stubFetch([
      fakeResponse(
        { statusCode: 401, message: '用户名或密码错误' },
        { ok: false, status: 401 },
      ),
    ]);
    const err = await apiFetch('/auth/login', {
      method: 'POST',
      skipAuthRetry: true,
      body: JSON.stringify({ username: 'a', password: 'b' }),
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(authExpired).not.toHaveBeenCalled();
  });

  it('并发 401 single-flight：共享同一次恢复，只注册一次', async () => {
    const fetchMock = stubFetch([
      fakeResponse({ statusCode: 401 }, { ok: false, status: 401 }),
      fakeResponse({ statusCode: 401 }, { ok: false, status: 401 }),
      fakeResponse({
        access_token: 'shared-token',
        player: playerOf('guest_new'),
      }),
      fakeResponse({ sessionId: 'a' }),
      fakeResponse({ sessionId: 'b' }),
    ]);
    const [a, b] = await Promise.all([
      apiFetch<{ sessionId: string }>('/blackjack/sessions', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
      apiFetch<{ sessionId: string }>('/blackjack/sessions', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    ]);
    expect(a.sessionId).toBe('a');
    expect(b.sessionId).toBe('b');
    // 2 次业务请求 + 1 次共享恢复（register）+ 2 次重试 = 5；register 只发生一次
    expect(fetchMock).toHaveBeenCalledTimes(5);
    const registerCalls = fetchMock.mock.calls.filter((c) =>
      String(c[0]).includes('/auth/register'),
    );
    expect(registerCalls).toHaveLength(1);
    // 两次重试都取到恢复后的最新 token
    expect(authHeaderOf(fetchMock.mock.calls[3])).toBe('Bearer shared-token');
    expect(authHeaderOf(fetchMock.mock.calls[4])).toBe('Bearer shared-token');
  });

  it('重登与重注册均失败 → emit auth:expired 一次并抛错（原请求未重试）', async () => {
    presetSession();
    const fetchMock = stubFetch([
      fakeResponse({ statusCode: 401 }, { ok: false, status: 401 }),
      fakeResponse({ statusCode: 401 }, { ok: false, status: 401 }),
      fakeResponse({ statusCode: 500 }, { ok: false, status: 500 }),
    ]);
    const err = await apiFetch('/blackjack/sessions', {
      method: 'POST',
      body: JSON.stringify({}),
    }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    // 原请求 + 重登(401) + 重注册尝试(500) = 3 次调用；恢复失败无重试价值
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(authExpired).toHaveBeenCalledTimes(1);
  });

  it('重登成功但重试仍 401 → phase 2 重注册 → 第二次重试成功（重试上限 = 原请求 + 2）', async () => {
    presetSession({ username: 'guest_old' });
    const fetchMock = stubFetch([
      fakeResponse({ statusCode: 401 }, { ok: false, status: 401 }),
      fakeResponse({ access_token: 'fresh-1', player: playerOf('guest_old') }),
      fakeResponse({ statusCode: 401 }, { ok: false, status: 401 }),
      fakeResponse({
        access_token: 'reborn-2',
        player: playerOf('guest_reborn'),
      }),
      fakeResponse({ sessionId: 's-1' }),
    ]);
    const result = await apiFetch<{ sessionId: string }>(
      '/blackjack/sessions',
      {
        method: 'POST',
        body: JSON.stringify({}),
      },
    );
    expect(result.sessionId).toBe('s-1');
    expect(fetchMock).toHaveBeenCalledTimes(5);
    // 第一次重试带重登后的 token，第二次重试带重注册后的 token（均取最新）
    expect(authHeaderOf(fetchMock.mock.calls[2])).toBe('Bearer fresh-1');
    expect(authHeaderOf(fetchMock.mock.calls[4])).toBe('Bearer reborn-2');
    // 重注册生成新 uuid，不与旧用户名相同
    expect(String(bodyOf(fetchMock.mock.calls[3]).username)).toMatch(/^guest_/);
    expect(String(bodyOf(fetchMock.mock.calls[3]).username)).not.toBe(
      'guest_old',
    );
    expect(authExpired).not.toHaveBeenCalled();
  });

  it('并发 bootstrap（StrictMode 双调用场景）只注册一次游客', async () => {
    const fetchMock = stubFetch([
      fakeResponse({ access_token: 'boot-1', player: playerOf('guest_boot') }),
    ]);
    const [a, b] = await Promise.all([bootstrapAuth(), bootstrapAuth()]);
    expect(a.player.username).toBe('guest_boot');
    expect(b.player.username).toBe('guest_boot');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // 成功结果被缓存：后续调用不再发请求
    await bootstrapAuth();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

/** 账号注销链路（二期 P1，2026-11-30 收尾整改） */
describe('账号注销链路', () => {
  const authExpired = vi.fn();
  let offExpired: () => void = () => {};

  function stubFetchForDelete(
    responses: Array<ReturnType<typeof fakeResponse>>,
  ) {
    const fetchMock = vi.fn().mockImplementation(() => {
      const response = responses.shift();
      if (!response) {
        return Promise.reject(new Error('mock 响应已耗尽：出现了预期外的请求'));
      }
      return Promise.resolve(response);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  beforeEach(() => {
    localStorage.clear();
    setAccessToken(null);
    resetRecoveryStateForTests();
    authExpired.mockClear();
    offExpired = onAuthExpired(authExpired);
  });
  afterEach(() => {
    offExpired();
    vi.unstubAllGlobals();
  });

  it('deleteAccount 发送 DELETE 且 skipAuthRetry：401 时不触发恢复链路（避免注销新游客）', async () => {
    presetSession();
    const fetchMock = stubFetchForDelete([
      fakeResponse(
        { statusCode: 401, message: '未登录' },
        { ok: false, status: 401 },
      ),
    ]);
    const err = await deleteAccount().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    // 仅一次请求：401 后无静默重登 / 无游客重注册（否则会用新游客 token 重试 DELETE）
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe('DELETE');
    // 恢复链路未触发
    expect(authExpired).not.toHaveBeenCalled();
  });

  it('注销后 invalidateAuthSession：再次 bootstrap 注册新游客（新 player.id）且旧 token 不再注入', async () => {
    presetSession(); // 旧玩家 id=7 / guest_old / stale-token
    const fetchMock = stubFetchForDelete([
      fakeResponse({ deleted: true }), // DELETE /auth/account
      fakeResponse({
        access_token: 'guest-new-token',
        player: { id: 99, username: 'guest_new1', nickname: '游客' },
      }), // 无凭据 → 注册新游客
    ]);

    await deleteAccount();
    clearSession();
    invalidateAuthSession();
    const session = await bootstrapAuth();

    // 新 player.id 与新的 guest_ 用户名（不是旧会话缓存）
    expect(session.player.id).toBe(99);
    expect(session.player.id).not.toBe(7);
    expect(session.player.username).toMatch(/^guest_/);
    // 旧 token 不再注入：注册请求（无凭据）无 Authorization 头
    const registerCall = fetchMock.mock.calls[1];
    expect(authHeaderOf(registerCall)).toBeNull();
    // 新 token 已注入内存并持久化
    expect(loadSession()?.player.id).toBe(99);
    expect(loadSession()?.accessToken).toBe('guest-new-token');
  });
});
