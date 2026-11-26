import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { playBlackjackAction, startBlackjackSession } from '../../../api/blackjack';
import type { BlackjackStateView } from '../../../api/blackjack';
import { useBlackjackGame } from './useBlackjackGame';

vi.mock('../../../api/blackjack', () => ({
  startBlackjackSession: vi.fn(),
  playBlackjackAction: vi.fn(),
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

/** 手动控制 resolve/reject 的延迟 promise，用于模拟请求进行中 */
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

  it('start 失败：写入 error，不产生 state', async () => {
    vi.mocked(startBlackjackSession).mockRejectedValue(new Error('网络异常'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    expect(result.current.phase).toBe('idle');
    expect(result.current.state).toBeNull();
    expect(result.current.error).toBe('网络异常');
    expect(result.current.busy).toBe(false);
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
    expect(playBlackjackAction).toHaveBeenCalledWith('s-1', 'stand');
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

  it('act 失败：写入 error 并保留上一个 state', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const { result } = renderHook(() => useBlackjackGame());
    await act(async () => {
      await result.current.start();
    });
    vi.mocked(playBlackjackAction).mockRejectedValue(new Error('请求失败（400）'));
    await act(async () => {
      await result.current.act('hit');
    });
    expect(result.current.error).toBe('请求失败（400）');
    expect(result.current.phase).toBe('playing');
  });
});
