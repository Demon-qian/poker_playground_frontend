import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import {
  startRunningFastSession,
  submitRunningFastAction,
} from '@/api/running-fast';
import type {
  RunningFastAction,
  RunningFastStateView,
} from '@/api/running-fast';
import { useRunningFastGame } from './useRunningFastGame';

vi.mock('@/api/running-fast', () => ({
  startRunningFastSession: vi.fn(),
  submitRunningFastAction: vi.fn(),
  // 映射纯函数在 src/api/running-fast.test.ts 独立覆盖；本文件透传，聚焦 hook 行为
  toRunningFastView: (dto: RunningFastStateView) => dto,
}));

const playingState = (sessionId: string): RunningFastStateView => ({
  sessionId,
  status: 'player_turn',
  playerHand: [
    { rank: '3', suit: 'S' },
    { rank: '9', suit: 'D' },
    { rank: '2', suit: 'H' },
  ],
  bots: [
    { botId: 'bot-1', remaining: 15 },
    { botId: 'bot-2', remaining: 16 },
  ],
  table: null,
  freeTurn: true,
  result: null,
  revealedHands: null,
});

const pressedState = (sessionId: string): RunningFastStateView => ({
  ...playingState(sessionId),
  table: { seat: 'bot-1', cards: [{ rank: '7', suit: 'C' }], kind: 'single' },
  freeTurn: false,
});

const finishedState = (sessionId: string): RunningFastStateView => ({
  sessionId,
  status: 'finished',
  playerHand: [],
  bots: [
    { botId: 'bot-1', remaining: 6 },
    { botId: 'bot-2', remaining: 10 },
  ],
  table: { seat: 'player', cards: [{ rank: '2', suit: 'H' }], kind: 'single' },
  freeTurn: false,
  result: 'win',
  revealedHands: { 'bot-1': [], 'bot-2': [] },
});

/** 手动控制 resolve 的延迟 promise，用于模拟请求进行中 */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('useRunningFastGame', () => {
  beforeEach(() => {
    vi.mocked(startRunningFastSession).mockReset();
    vi.mocked(submitRunningFastAction).mockReset();
  });

  it('初始为 idle，未发任何请求', () => {
    const { result } = renderHook(() => useRunningFastGame());
    expect(result.current.phase).toBe('idle');
    expect(result.current.state).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.busy).toBe(false);
    expect(startRunningFastSession).not.toHaveBeenCalled();
  });

  it('start 成功：进入 playing，state 为后端返回', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.phase).toBe('playing');
    expect(result.current.state?.sessionId).toBe('s-1');
    expect(result.current.error).toBeNull();
    expect(result.current.busy).toBe(false);
  });

  it('start 失败：写入结构化错误（保留 status），不产生 state', async () => {
    vi.mocked(startRunningFastSession).mockRejectedValue(
      new ApiError('未登录', 401),
    );
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.phase).toBe('idle');
    expect(result.current.state).toBeNull();
    expect(result.current.error).toEqual({ message: '未登录', status: 401 });
    expect(result.current.busy).toBe(false);
  });

  it('play 成功：提交选中的牌，state 更新为电脑推进后的真人回合', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(submitRunningFastAction).mockResolvedValue(pressedState('s-1'));
    const action: RunningFastAction = {
      type: 'play',
      cards: [{ rank: '9', suit: 'D' }],
    };
    await act(async () => {
      await result.current.act(action);
    });
    expect(submitRunningFastAction).toHaveBeenCalledWith(
      's-1',
      action,
      expect.anything(),
    );
    expect(result.current.phase).toBe('playing');
    expect(result.current.state?.table?.seat).toBe('bot-1');
    expect(result.current.busy).toBe(false);
  });

  it('pass 成功：提交过牌动作', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(pressedState('s-1'));
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(submitRunningFastAction).mockResolvedValue(pressedState('s-1'));
    await act(async () => {
      await result.current.act({ type: 'pass' });
    });
    expect(submitRunningFastAction).toHaveBeenCalledWith(
      's-1',
      { type: 'pass' },
      expect.anything(),
    );
    expect(result.current.phase).toBe('playing');
  });

  it('对局中重复 start 被忽略；终局后 start 也被忽略，重开必须先 reset', async () => {
    vi.mocked(startRunningFastSession)
      .mockResolvedValueOnce(playingState('s-1'))
      .mockResolvedValueOnce(playingState('s-2'));
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.start();
    });
    expect(startRunningFastSession).toHaveBeenCalledTimes(1);
    vi.mocked(submitRunningFastAction).mockResolvedValue(finishedState('s-1'));
    await act(async () => {
      await result.current.act({
        type: 'play',
        cards: [{ rank: '2', suit: 'H' }],
      });
    });
    expect(result.current.phase).toBe('settled');
    await act(async () => {
      await result.current.start();
    });
    expect(startRunningFastSession).toHaveBeenCalledTimes(1);
    // reset → 重新开局
    act(() => {
      result.current.reset();
    });
    await act(async () => {
      await result.current.start();
    });
    expect(startRunningFastSession).toHaveBeenCalledTimes(2);
    expect(result.current.state?.sessionId).toBe('s-2');
  });

  it('busy 重入保护：act 进行中重复触发不并发发第二次请求', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    const d = deferred<RunningFastStateView>();
    vi.mocked(submitRunningFastAction).mockReturnValue(d.promise);
    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.act({ type: 'pass' });
    });
    expect(result.current.busy).toBe(true);
    act(() => {
      void result.current.act({
        type: 'play',
        cards: [{ rank: '2', suit: 'H' }],
      });
    });
    await act(async () => {
      d.resolve(pressedState('s-1'));
      await first;
    });
    expect(submitRunningFastAction).toHaveBeenCalledTimes(1);
  });

  it('组件卸载时 abort 进行中的请求，响应到达后不再更新状态', async () => {
    const d = deferred<RunningFastStateView>();
    const captured: { signal: AbortSignal | null } = { signal: null };
    vi.mocked(startRunningFastSession).mockImplementation((opts) => {
      captured.signal = opts?.signal ?? null;
      return d.promise;
    });
    const { result, unmount } = renderHook(() => useRunningFastGame());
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
    expect(result.current.state).toBeNull();
  });

  it('卸载→重挂载竞态：旧实例未决请求的响应不写进重挂载实例（signal.aborted 兜底）', async () => {
    const d = deferred<RunningFastStateView>();
    vi.mocked(startRunningFastSession).mockReturnValue(d.promise);
    const first = renderHook(() => useRunningFastGame());
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = first.result.current.start();
    });
    first.unmount();
    const second = renderHook(() => useRunningFastGame());
    await act(async () => {
      d.resolve(playingState('s-old'));
      await pending;
    });
    expect(second.result.current.state).toBeNull();
    expect(second.result.current.busy).toBe(false);
    expect(second.result.current.error).toBeNull();
  });

  it('act 失败（400 压不起）：写入错误并保留上一个 state', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(pressedState('s-1'));
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(submitRunningFastAction).mockRejectedValue(
      new ApiError('压不起桌面牌型', 400),
    );
    await act(async () => {
      await result.current.act({
        type: 'play',
        cards: [{ rank: '3', suit: 'S' }],
      });
    });
    expect(result.current.error).toEqual({
      message: '压不起桌面牌型',
      status: 400,
    });
    expect(result.current.phase).toBe('playing');
    expect(result.current.state?.sessionId).toBe('s-1');
    expect(result.current.busy).toBe(false);
  });

  it('act 收到 404：清空对局回 idle（旧牌桌不可再操作），错误保留 status 供 UI 引导重开', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(submitRunningFastAction).mockRejectedValue(
      new ApiError('会话不存在', 404),
    );
    await act(async () => {
      await result.current.act({ type: 'pass' });
    });
    expect(result.current.state).toBeNull();
    expect(result.current.phase).toBe('idle');
    expect(result.current.error).toEqual({
      message: '会话不存在',
      status: 404,
    });
    expect(result.current.busy).toBe(false);
  });

  it('终局后 act 直接忽略，不再发请求', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useRunningFastGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(submitRunningFastAction).mockResolvedValue(finishedState('s-1'));
    await act(async () => {
      await result.current.act({
        type: 'play',
        cards: [{ rank: '2', suit: 'H' }],
      });
    });
    expect(result.current.phase).toBe('settled');
    await act(async () => {
      await result.current.act({ type: 'pass' });
    });
    expect(submitRunningFastAction).toHaveBeenCalledTimes(1);
  });
});
