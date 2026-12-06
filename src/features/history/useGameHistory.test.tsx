import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import { listGameRecords } from '@/api/game-records';
import type { GameRecordDto, GameRecordsPageDto } from '@/api/game-records';
import { useGameHistory } from './useGameHistory';

// 只 mock 网络函数；toGameRecordView / toGameTypeParam 走真实实现（映射已独立覆盖）
vi.mock('@/api/game-records', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/game-records')>();
  return {
    ...actual,
    listGameRecords: vi.fn(),
  };
});

const dto = (
  id: number,
  gameType = 'blackjack',
  result = 'win',
): GameRecordDto => ({
  id,
  sessionId: `session-${id}`,
  gameType,
  playerId: 1,
  result,
  startedAt: '2026-11-29T08:00:00.000Z',
  endedAt: '2026-11-29T08:01:00.000Z',
  createdAt: '2026-11-29T08:01:00.000Z',
});

const page = (
  ids: number[],
  nextCursor: number | null,
): GameRecordsPageDto => ({
  items: ids.map((id) => dto(id)),
  next_cursor: nextCursor,
});

/** 手动控制 resolve 的延迟 promise */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useGameHistory（游标分页状态机）', () => {
  beforeEach(() => {
    vi.mocked(listGameRecords).mockReset();
  });

  it('首屏加载：items 落地、游标透传、loading 复位，game_type 参数正确', async () => {
    vi.mocked(listGameRecords).mockResolvedValue(page([1, 2], 2));
    const { result } = renderHook(() => useGameHistory());
    await act(async () => {});
    expect(result.current.loading).toBe(false);
    expect(result.current.items).toHaveLength(2);
    expect(result.current.items[0].gameLabel).toBe('21 点');
    expect(result.current.nextCursor).toBe(2);
    expect(listGameRecords).toHaveBeenCalledWith(
      { gameType: undefined, beforeId: undefined, limit: 20 },
      expect.anything(),
    );
    expect(result.current.error).toBeNull();
  });

  it('加载更多：按游标追加累积，不覆盖已有列表', async () => {
    vi.mocked(listGameRecords)
      .mockResolvedValueOnce(page([1, 2], 2))
      .mockResolvedValueOnce(page([3, 4], 4));
    const { result } = renderHook(() => useGameHistory());
    await act(async () => {});
    await act(async () => {
      result.current.loadMore();
    });
    expect(result.current.items.map((item) => item.id)).toEqual([1, 2, 3, 4]);
    expect(result.current.nextCursor).toBe(4);
    expect(listGameRecords).toHaveBeenLastCalledWith(
      { gameType: undefined, beforeId: 2, limit: 20 },
      expect.anything(),
    );
  });

  it('游标耗尽：loadMore 不再发请求（UI 由此隐藏按钮）', async () => {
    vi.mocked(listGameRecords).mockResolvedValue(page([1], null));
    const { result } = renderHook(() => useGameHistory());
    await act(async () => {});
    await act(async () => {
      result.current.loadMore();
    });
    expect(listGameRecords).toHaveBeenCalledTimes(1);
  });

  it('筛选切换：game_type 参数切换并重置列表，重拉首屏', async () => {
    vi.mocked(listGameRecords)
      .mockResolvedValueOnce(page([1, 2], 2))
      .mockResolvedValueOnce(page([9], null));
    const { result } = renderHook(() => useGameHistory());
    await act(async () => {});
    await act(async () => {
      result.current.setFilter('running-fast');
    });
    expect(result.current.filter).toBe('running-fast');
    expect(result.current.items.map((item) => item.id)).toEqual([9]);
    // gameLabel 来自 DTO 的 game_type 映射（fixture 为 blackjack → 21 点），筛选参数不影响映射
    expect(result.current.items[0].gameLabel).toBe('21 点');
    expect(listGameRecords).toHaveBeenLastCalledWith(
      { gameType: 'running-fast', beforeId: undefined, limit: 20 },
      expect.anything(),
    );
  });

  it('加载更多进行中切筛选：loadingMore 复位，新首屏完成后追加按钮可用（2026-11-29 整改）', async () => {
    vi.mocked(listGameRecords)
      .mockResolvedValueOnce(page([1, 2], 2))
      .mockImplementationOnce(() => new Promise<GameRecordsPageDto>(() => {})) // 加载更多挂起
      .mockResolvedValueOnce(page([9], null)); // 切筛选后的新首屏
    const { result } = renderHook(() => useGameHistory());
    await act(async () => {});
    act(() => {
      result.current.loadMore();
    });
    expect(result.current.loadingMore).toBe(true);
    // 追加请求还挂着，切筛选：loadingMore 立即复位，新首屏完成后保持 false
    await act(async () => {
      result.current.setFilter('running-fast');
    });
    expect(result.current.loadingMore).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.items.map((item) => item.id)).toEqual([9]);
  });

  it('追加失败 retry：保留已加载列表按游标重拉当前页，不重复首屏（2026-11-29 整改）', async () => {
    vi.mocked(listGameRecords)
      .mockResolvedValueOnce(page([1, 2], 2))
      .mockRejectedValueOnce(
        new ApiError('网络异常，请检查后端服务是否可用', 0),
      )
      .mockResolvedValueOnce(page([3, 4], 4));
    const { result } = renderHook(() => useGameHistory());
    await act(async () => {});
    await act(async () => {
      result.current.loadMore();
    });
    // 追加失败：错误条展示，已加载的 2 条保留
    expect(result.current.error?.message).toContain('网络异常');
    expect(result.current.error?.append).toBe(true);
    expect(result.current.error?.cursor).toBe(2);
    expect(result.current.items.map((item) => item.id)).toEqual([1, 2]);
    // retry：按失败上下文重拉当前页（游标 2 追加），共 3 次请求、最终 4 条
    await act(async () => {
      result.current.retry();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.items.map((item) => item.id)).toEqual([1, 2, 3, 4]);
    expect(listGameRecords).toHaveBeenCalledTimes(3);
    expect(listGameRecords).toHaveBeenLastCalledWith(
      { gameType: undefined, beforeId: 2, limit: 20 },
      expect.anything(),
    );
  });

  it('筛选切换并发防护：旧请求作废不污染新列表；迟到 settle 不破坏新请求的锁（2026-11-29 强化）', async () => {
    const captured: Array<AbortSignal | null> = [];
    const dOld = deferred<GameRecordsPageDto>();
    const dNew = deferred<GameRecordsPageDto>();
    vi.mocked(listGameRecords)
      .mockImplementationOnce((_query, opts) => {
        // 首屏（all）挂起不返回
        captured.push(opts?.signal ?? null);
        return dOld.promise;
      })
      .mockImplementationOnce((_query, opts) => {
        // 切筛选后的新首屏（同样挂起，后手动放行）
        captured.push(opts?.signal ?? null);
        return dNew.promise;
      });
    const { result } = renderHook(() => useGameHistory());
    // 首屏还挂着，切筛选：旧请求 abort + 代次作废 + 立即释放锁
    act(() => {
      result.current.setFilter('running-fast');
    });
    // 新首屏先完成落地
    await act(async () => {
      dNew.resolve(page([9], 9));
    });
    expect(result.current.items.map((item) => item.id)).toEqual([9]);
    expect(result.current.nextCursor).toBe(9);
    // 旧请求此刻才迟到 settle：不得写进 running-fast 列表
    await act(async () => {
      dOld.resolve(page([1, 2, 3], 3));
    });
    expect(result.current.items.map((item) => item.id)).toEqual([9]);
    // 旧请求被 abort（切筛选时主动中止）
    expect(captured[0]?.aborted).toBe(true);
    // 迟到的旧 finally 未破坏锁 / controller：loadMore 仍按游标正常追加
    vi.mocked(listGameRecords).mockResolvedValueOnce(page([10, 11], 11));
    await act(async () => {
      result.current.loadMore();
    });
    expect(result.current.items.map((item) => item.id)).toEqual([9, 10, 11]);
    expect(listGameRecords).toHaveBeenLastCalledWith(
      { gameType: 'running-fast', beforeId: 9, limit: 20 },
      expect.anything(),
    );
  });

  it('加载失败：写入结构化错误，retry 重拉首屏恢复', async () => {
    vi.mocked(listGameRecords)
      .mockRejectedValueOnce(
        new ApiError('网络异常，请检查后端服务是否可用', 0),
      )
      .mockResolvedValueOnce(page([1], null));
    const { result } = renderHook(() => useGameHistory());
    await act(async () => {});
    expect(result.current.error?.message).toContain('网络异常');
    expect(result.current.loading).toBe(false);
    await act(async () => {
      result.current.retry();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.items).toHaveLength(1);
  });

  it('组件卸载时 abort 进行中的请求，响应到达后不再更新状态', async () => {
    const d = deferred<GameRecordsPageDto>();
    const captured: { signal: AbortSignal | null } = { signal: null };
    vi.mocked(listGameRecords).mockImplementationOnce((_query, opts) => {
      captured.signal = opts?.signal ?? null;
      return d.promise;
    });
    const { result, unmount } = renderHook(() => useGameHistory());
    unmount();
    expect(captured.signal?.aborted).toBe(true);
    await act(async () => {
      d.resolve(page([1], null));
    });
    expect(result.current.items).toEqual([]);
  });

  // 注：StrictMode 双挂载导致首屏被旧锁挡死的缺陷（2026-11-29 狗粮发现）已修复——
  // cleanup 立即释放飞行锁而非等待被中止的 fetch settle，机制与 setFilter 释放路径
  // 相同（由上方「筛选切换并发防护」用例覆盖）。React 19 + renderHook 的测试环境
  // 不触发 StrictMode 双挂载（setup 仅执行一次），无法单测复现，真实浏览器狗粮验证。
});
