import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch, setAccessToken } from './http';

/** 轻量 response 桩：不依赖全局 Response，json 可控（可抛错模拟非 JSON） */
function fakeResponse(
  body: unknown,
  { ok = true, status = 200, jsonError = false } = {},
) {
  return {
    ok,
    status,
    json: async () => {
      if (jsonError) throw new Error('Unexpected token');
      return body;
    },
  };
}

describe('apiFetch', () => {
  beforeEach(() => {
    setAccessToken(null);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('拼接 baseURL 与 path：两侧多余斜杠被 trim，不丢 /api 前缀', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ ok: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    await apiFetch('/blackjack/sessions');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/blackjack/sessions',
      expect.anything(),
    );
  });

  it('无 body 时（GET/POST 空体）不设置 Content-Type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ ok: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    await apiFetch('/health');
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Headers).get('Content-Type')).toBeNull();
  });

  it('有 body 时设置 Content-Type: application/json', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ ok: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    await apiFetch('/blackjack/sessions/s-1/actions', {
      method: 'POST',
      body: JSON.stringify({ action: 'hit' }),
    });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Headers).get('Content-Type')).toBe(
      'application/json',
    );
  });

  it('setAccessToken 注入后携带 Authorization，置 null 后移除', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ ok: 1 }));
    vi.stubGlobal('fetch', fetchMock);

    setAccessToken('token-1');
    await apiFetch('/health');
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toBeInstanceOf(
      Headers,
    );
    expect(
      ((fetchMock.mock.calls[0][1] as RequestInit).headers as Headers).get(
        'Authorization',
      ),
    ).toBe('Bearer token-1');

    setAccessToken(null);
    await apiFetch('/health');
    expect(
      ((fetchMock.mock.calls[1][1] as RequestInit).headers as Headers).get(
        'Authorization',
      ),
    ).toBeNull();
  });

  it('HTTP 非 2xx：抛 ApiError 且保留 statusCode，message 数组 join 为可读文本', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        fakeResponse(
          { statusCode: 400, message: ['动作类型不合法', '手牌归属错误'] },
          { ok: false, status: 400 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    const err = await apiFetch('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(400);
    expect((err as ApiError).message).toBe('动作类型不合法；手牌归属错误');
  });

  it('响应无 message 字段时使用兜底文案（含 statusCode）', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(fakeResponse(null, { ok: false, status: 500 }));
    vi.stubGlobal('fetch', fetchMock);
    const err = await apiFetch('/x').catch((e: unknown) => e);
    expect((err as ApiError).message).toBe('请求失败（500）');
    expect((err as ApiError).status).toBe(500);
  });

  it('2xx 但响应非 JSON 对象：抛 ApiError 而不是把 null 当合法数据', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(fakeResponse(null, { jsonError: true }));
    vi.stubGlobal('fetch', fetchMock);
    const err = await apiFetch<{ a: number }>('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).message).toBe('响应格式异常（非 JSON 对象）');
    expect((err as ApiError).status).toBe(200);
  });

  it('fetch 网络异常：统一包装为 ApiError（status = 0）', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);
    const err = await apiFetch('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(0);
    expect((err as ApiError).message).toBe('网络异常，请检查后端服务是否可用');
  });
});
