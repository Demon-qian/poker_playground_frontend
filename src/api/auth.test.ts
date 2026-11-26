import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch, onAuthExpired, setAccessToken } from './http';
import { loadSession, saveSession } from './auth';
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
  let calls: unknown[][] = [];
  const authExpired = vi.fn();
  let offExpired: () => void = () => {};

  beforeEach(() => {
    localStorage.clear();
    setAccessToken(null);
    calls = [];
    authExpired.mockClear();
    offExpired = onAuthExpired(authExpired);
  });
  afterEach(() => {
    offExpired();
    vi.unstubAllGlobals();
  });

  /** 按调用序返回响应的 fetch 桩 */
  function stubFetch(responses: Array<ReturnType<typeof fakeResponse>>) {
    const fetchMock = vi.fn().mockImplementation(() => {
      const response = responses.shift();
      calls.push(fetchMock.mock.calls[fetchMock.mock.calls.length - 1]);
      return Promise.resolve(response ?? fakeResponse({ statusCode: 500, message: 'mock 缺响应' }, { ok: false, status: 500 }));
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('无凭据首访 401 → 直接注册新游客 → 重试成功且携带新 token', async () => {
    const fetchMock = stubFetch([
      fakeResponse({ statusCode: 401, message: '未登录' }, { ok: false, status: 401 }),
      fakeResponse({ access_token: 'guest-token', player: playerOf('guest_new') }),
      fakeResponse({ sessionId: 's-1' }),
    ]);
    const result = await apiFetch<{ sessionId: string }>('/blackjack/sessions', {
      method: 'POST',
      body: JSON.stringify({}),
    });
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
      fakeResponse({ statusCode: 401, message: 'token 过期' }, { ok: false, status: 401 }),
      fakeResponse({ access_token: 'fresh-token', player: playerOf('guest_old') }),
      fakeResponse({ sessionId: 's-1' }),
    ]);
    await apiFetch('/blackjack/sessions', { method: 'POST', body: JSON.stringify({}) });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // 第二次调用是登录：用的是持久化的旧凭据
    expect(bodyOf(fetchMock.mock.calls[1])).toMatchObject({ username: 'guest_old', password: 'pw-old' });
    expect(authHeaderOf(fetchMock.mock.calls[2])).toBe('Bearer fresh-token');
    expect(authExpired).not.toHaveBeenCalled();
  });

  it('游客凭据失效 → 重登 401 → 重注册全新游客（新 uuid）→ 重试成功', async () => {
    presetSession({ username: 'guest_old' });
    const fetchMock = stubFetch([
      fakeResponse({ statusCode: 401, message: 'token 过期' }, { ok: false, status: 401 }),
      fakeResponse({ statusCode: 401, message: '凭据失效' }, { ok: false, status: 401 }),
      fakeResponse({ access_token: 'reborn-token', player: playerOf('guest_reborn') }),
      fakeResponse({ sessionId: 's-1' }),
    ]);
    await apiFetch('/blackjack/sessions', { method: 'POST', body: JSON.stringify({}) });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const newUsername = String(bodyOf(fetchMock.mock.calls[2]).username);
    expect(newUsername).toMatch(/^guest_/);
    expect(newUsername).not.toBe('guest_old');
    expect(authHeaderOf(fetchMock.mock.calls[3])).toBe('Bearer reborn-token');
  });

  it('正式账号凭据失效 → 不重注册，emit auth:expired 并抛 401', async () => {
    presetSession({ isGuest: false, username: 'alice', password: 'secret' });
    const fetchMock = stubFetch([
      fakeResponse({ statusCode: 401, message: 'token 过期' }, { ok: false, status: 401 }),
      fakeResponse({ statusCode: 401, message: '凭据失效' }, { ok: false, status: 401 }),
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
      fakeResponse({ statusCode: 401, message: '用户名或密码错误' }, { ok: false, status: 401 }),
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
      fakeResponse({ access_token: 'shared-token', player: playerOf('guest_new') }),
      fakeResponse({ sessionId: 'a' }),
      fakeResponse({ sessionId: 'b' }),
    ]);
    const [a, b] = await Promise.all([
      apiFetch<{ sessionId: string }>('/blackjack/sessions', { method: 'POST', body: JSON.stringify({}) }),
      apiFetch<{ sessionId: string }>('/blackjack/sessions', { method: 'POST', body: JSON.stringify({}) }),
    ]);
    expect(a.sessionId).toBe('a');
    expect(b.sessionId).toBe('b');
    // 2 次业务请求 + 1 次共享恢复（register）+ 2 次重试 = 5；register 只发生一次
    expect(fetchMock).toHaveBeenCalledTimes(5);
    const registerCalls = fetchMock.mock.calls.filter((c) => String(c[0]).includes('/auth/register'));
    expect(registerCalls).toHaveLength(1);
    // 两次重试都取到恢复后的最新 token
    expect(authHeaderOf(fetchMock.mock.calls[3])).toBe('Bearer shared-token');
    expect(authHeaderOf(fetchMock.mock.calls[4])).toBe('Bearer shared-token');
  });

  it('重试两次仍 401 → emit auth:expired 一次并抛错', async () => {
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
    // 原请求 + 重登 + 重注册尝试（phase2 返回 false 因为 register 500）= 3 次调用
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(authExpired).toHaveBeenCalledTimes(1);
  });
});
