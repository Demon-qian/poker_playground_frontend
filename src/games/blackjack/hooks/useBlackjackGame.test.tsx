import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import { playBlackjackAction, startBlackjackSession } from '@/api/blackjack';
import type { BlackjackStateView } from '@/api/blackjack';
import { useBlackjackGame } from './useBlackjackGame';

vi.mock('@/api/blackjack', () => ({
  startBlackjackSession: vi.fn(),
  playBlackjackAction: vi.fn(),
  // 映射纯函数在 src/api/blackjack.test.ts 独立覆盖；本文件透传，聚焦 hook 行为
  toBlackjackView: (dto: BlackjackStateView) => dto,
}));

const playingState = (sessionId: string): BlackjackStateView => ({
  sessionId,
  status: 'player_turn',
  playerHand: [
    { rank: 'A', suit: 'S' },
    { rank: 'K', suit: 'H' },
  ],
  playerScore: 21,
  dealerHand: [{ rank: '9', suit: 'D' }],
  dealerScore: null,
  result: null,
});

const finishedState = (sessionId: string): BlackjackStateView => ({
  sessionId,
  status: 'finished',
  playerHand: [
    { rank: 'A', suit: 'S' },
    { rank: 'K', suit: 'H' },
  ],
  playerScore: 21,
  dealerHand: [
    { rank: '9', suit: 'D' },
    { rank: 'Q', suit: 'C' },
  ],
  dealerScore: 19,
  result: 'win',
});

/** 手动控制 resolve 的延迟 promise，用于模拟请求进行中 */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('useBlackjackGame', () => {
  beforeEach(() => {
    vi.mocked(startBlackjackSession).mockReset();
    vi.mocked(playBlackjackAction).mockReset();
  });

  it('初始为 idle，未发任何请求', () => {
    const { result } = renderHook(() => useBlackjackGame());
    expect(result.current.phase).toBe('idle');
    expect(result.current.state).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.busy).toBe(false);
    expect(startBlackjackSession).not.toHaveBeenCalled();
  });

  it('start 成功：进入 playing，state 为后端返回', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.phase).toBe('playing');
    expect(result.current.state?.sessionId).toBe('s-1');
    expect(result.current.error).toBeNull();
    expect(result.current.busy).toBe(false);
  });

  it('start 失败：写入结构化错误（保留 status），不产生 state', async () => {
    vi.mocked(startBlackjackSession).mockRejectedValue(
      new ApiError('未登录', 401),
    );
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.phase).toBe('idle');
    expect(result.current.state).toBeNull();
    expect(result.current.error).toEqual({ message: '未登录', status: 401 });
    expect(result.current.busy).toBe(false);
  });

  it('对局中（playing）重复 start 被忽略：不重开、旧 session 不悬空', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.start();
    });
    expect(startBlackjackSession).toHaveBeenCalledTimes(1);
    expect(result.current.state?.sessionId).toBe('s-1');
    expect(result.current.phase).toBe('playing');
  });

  it('终局后 start 也被忽略，重开必须先 reset', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(playBlackjackAction).mockResolvedValue(finishedState('s-1'));
    await act(async () => {
      await result.current.act('stand');
    });
    expect(result.current.phase).toBe('settled');
    await act(async () => {
      await result.current.start();
    });
    expect(startBlackjackSession).toHaveBeenCalledTimes(1);
  });

  it('reset 回到 idle 并清错误，随后可重新开局', async () => {
    vi.mocked(startBlackjackSession)
      .mockResolvedValueOnce(playingState('s-1'))
      .mockResolvedValueOnce(playingState('s-2'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(playBlackjackAction).mockResolvedValue(finishedState('s-1'));
    await act(async () => {
      await result.current.act('stand');
    });
    act(() => {
      result.current.reset();
    });
    expect(result.current.phase).toBe('idle');
    expect(result.current.state).toBeNull();
    await act(async () => {
      await result.current.start();
    });
    expect(startBlackjackSession).toHaveBeenCalledTimes(2);
    expect(result.current.state?.sessionId).toBe('s-2');
    expect(result.current.phase).toBe('playing');
  });

  it('busy 重入保护：start 进行中重复触发不并发发第二次请求', async () => {
    const d = deferred<BlackjackStateView>();
    vi.mocked(startBlackjackSession).mockReturnValue(d.promise);
    const { result } = renderHook(() => useBlackjackGame());
    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.start();
    });
    // 请求进行中（pending），busy 已同步置位
    expect(result.current.busy).toBe(true);
    act(() => {
      void result.current.start();
    });
    await act(async () => {
      d.resolve(playingState('s-1'));
      await first;
    });
    expect(startBlackjackSession).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe('playing');
  });

  it('组件卸载时 abort 进行中的请求，响应到达后不再更新状态', async () => {
    const d = deferred<BlackjackStateView>();
    const captured: { signal: AbortSignal | null } = { signal: null };
    vi.mocked(startBlackjackSession).mockImplementation((opts) => {
      captured.signal = opts?.signal ?? null;
      return d.promise;
    });
    const { result, unmount } = renderHook(() => useBlackjackGame());
    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.start();
    });
    unmount();
    expect(captured.signal?.aborted).toBe(true);
    await act(async () => {
      d.resolve(playingState('s-1'));
      await first;
    });
    // 卸载后响应到达，不再 setState
    expect(result.current.state).toBeNull();
  });

  it('act 成功更新 state；终局响应派生为 settled', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(playBlackjackAction).mockResolvedValue(finishedState('s-1'));
    await act(async () => {
      await result.current.act('stand');
    });
    expect(playBlackjackAction).toHaveBeenCalledWith(
      's-1',
      'stand',
      expect.anything(),
    );
    expect(result.current.phase).toBe('settled');
    expect(result.current.state?.result).toBe('win');
    expect(result.current.busy).toBe(false);
  });

  it('终局后 act 直接忽略，不再发请求', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(playBlackjackAction).mockResolvedValue(finishedState('s-1'));
    await act(async () => {
      await result.current.act('stand');
    });
    await act(async () => {
      await result.current.act('hit');
    });
    expect(playBlackjackAction).toHaveBeenCalledTimes(1);
  });

  it('act 失败：写入错误并保留上一个 state', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(playBlackjackAction).mockRejectedValue(
      new ApiError('动作非法', 400),
    );
    await act(async () => {
      await result.current.act('hit');
    });
    expect(result.current.error).toEqual({ message: '动作非法', status: 400 });
    expect(result.current.phase).toBe('playing');
  });

  it('act 收到 404：清空对局回 idle（旧牌桌不可再操作），错误保留 status 供 UI 引导重开', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(playBlackjackAction).mockRejectedValue(
      new ApiError('会话不存在', 404),
    );
    await act(async () => {
      await result.current.act('hit');
    });
    expect(result.current.state).toBeNull();
    expect(result.current.phase).toBe('idle');
    expect(result.current.error).toEqual({
      message: '会话不存在',
      status: 404,
    });
    expect(result.current.busy).toBe(false);
  });

  it('卸载→重挂载竞态：旧实例未决请求的响应不写进重挂载实例（signal.aborted 兜底）', async () => {
    const d = deferred<BlackjackStateView>();
    vi.mocked(startBlackjackSession).mockReturnValue(d.promise);
    const first = renderHook(() => useBlackjackGame());
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = first.result.current.start();
    });
    // 卸载：abort + disposedRef 置位
    first.unmount();
    // 重挂载：新实例 disposedRef 复位为 false（StrictMode 场景）
    const second = renderHook(() => useBlackjackGame());
    expect(second.result.current.phase).toBe('idle');
    // 旧请求此刻才 resolve：不得污染新实例的状态
    await act(async () => {
      d.resolve(playingState('s-old'));
      await pending;
    });
    expect(second.result.current.state).toBeNull();
    expect(second.result.current.busy).toBe(false);
    expect(second.result.current.error).toBeNull();
  });
});
