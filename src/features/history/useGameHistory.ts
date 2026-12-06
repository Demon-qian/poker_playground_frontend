import { useCallback, useEffect, useRef, useState } from 'react';
import {
  listGameRecords,
  toGameRecordView,
  toGameTypeParam,
} from '@/api/game-records';
import type { GameRecordView, HistoryGameFilter } from '@/api/game-records';
import { ApiError } from '@/api/http';

/**
 * 结构化错误：UI 展示 message；cursor/append 记录失败请求的上下文，
 * retry 按此重拉当前页（追加失败保留已有列表，首屏失败才清空重拉）。
 */
export interface HistoryError {
  message: string;
  /** 失败请求的游标（首屏为 null） */
  cursor: number | null;
  /** 失败请求是否为追加（加载更多） */
  append: boolean;
}

/**
 * 历史记录游标分页状态机（前端应用层）：
 * - 筛选切换（setFilter）→ 重置列表并自动拉取首屏（useEffect 驱动）
 * - loadMore 用 next_cursor 追加；next_cursor 为 null 表示没有更多，按钮由 UI 隐藏
 * - retry 按失败上下文重拉：追加失败保留已有 items，首屏失败清空重拉（2026-11-29 整改）
 * - 并发防护（代次化飞行锁，2026-11-29 整改强化）：
 *   busyEpochRef 记录当前飞行请求所属代次，重入直接忽略；
 *   筛选切换 / 卸载时中止请求并**立即释放锁 + 递增代次**（不等被中止的 fetch settle），
 *   否则 StrictMode「挂载→模拟卸载→再挂载」下第二次首屏请求会被旧锁挡掉、首屏永久卡死（狗粮缺陷）；
 *   旧请求 finally 只释放自己代次的锁、只在 controller 仍是自己时清引用——
 *   迟到的旧请求不会清掉新请求的锁与 controller
 * - 卸载时 abort 进行中的请求；成功分支检查 signal.aborted，覆盖卸载→重挂载竞态
 */
export function useGameHistory() {
  const [items, setItems] = useState<GameRecordView[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [filter, setFilterState] = useState<HistoryGameFilter>('all');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<HistoryError | null>(null);

  const disposedRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  /** 请求代次：筛选切换 / 卸载 +1；响应回来时代次不匹配即丢弃 */
  const epochRef = useRef(0);
  /** 当前飞行请求的代次（null = 空闲）；finally 只释放自己代次的锁 */
  const busyEpochRef = useRef<number | null>(null);
  /** 当前筛选与游标的同步 ref（回调内读取，引用保持稳定） */
  const filterRef = useRef<HistoryGameFilter>('all');
  const nextCursorRef = useRef<number | null>(null);

  useEffect(() => {
    disposedRef.current = false;
    return () => {
      // 卸载（含 StrictMode 模拟卸载）：请求作废 + 立即释放锁 + 递增代次——
      // 重挂载后的新请求不被旧锁挡住，旧请求迟到 settle 也不会清掉新请求的锁
      disposedRef.current = true;
      epochRef.current += 1;
      busyEpochRef.current = null;
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  /**
   * 拉取一页并按代次落地。
   * 注意：同步段（首个 await 之前）不得调用 setState——首拉由 useEffect 驱动时，
   * effect 内同步 setState 会触发级联渲染（react-hooks set-state-in-effect）。
   * loading/error 标记改由调用方在触发时机设置：
   * - 挂载首拉：初始 state 即 loading=true / error=null，无需设置；
   * - setFilter / retry / loadMore 均为事件回调，回调内 setState 合规。
   */
  const fetchPage = useCallback(
    async (cursor: number | null, append: boolean) => {
      if (busyEpochRef.current !== null) return;
      const epoch = epochRef.current;
      busyEpochRef.current = epoch;
      const controller = new AbortController();
      controllerRef.current = controller;
      try {
        const page = await listGameRecords(
          {
            gameType: toGameTypeParam(filterRef.current),
            beforeId: cursor ?? undefined,
            limit: 20,
          },
          { signal: controller.signal },
        );
        if (
          disposedRef.current ||
          controller.signal.aborted ||
          epoch !== epochRef.current
        )
          return;
        const views = page.items.map(toGameRecordView);
        setItems((prev) => (append ? [...prev, ...views] : views));
        nextCursorRef.current = page.next_cursor;
        setNextCursor(page.next_cursor);
      } catch (e) {
        if (
          disposedRef.current ||
          controller.signal.aborted ||
          epoch !== epochRef.current
        )
          return;
        setError({
          message:
            e instanceof ApiError ? e.message : '加载历史记录失败，请稍后重试',
          cursor,
          append,
        });
      } finally {
        // 只清理自己那一代：controller 引用仍是自己才置 null（不覆盖新请求的）；
        // 锁同理（代次已推进说明自己已被作废，不得清掉新请求的锁）
        if (controllerRef.current === controller) controllerRef.current = null;
        if (busyEpochRef.current === epoch) busyEpochRef.current = null;
        if (!disposedRef.current && !controller.signal.aborted) {
          if (append) {
            setLoadingMore(false);
          } else {
            setLoading(false);
          }
        }
      }
    },
    [],
  );

  /** 筛选切换：代次 +1 使进行中的旧请求作废，重置列表后拉新首屏 */
  const setFilter = useCallback(
    (next: HistoryGameFilter) => {
      if (filterRef.current === next) return;
      filterRef.current = next;
      epochRef.current += 1;
      controllerRef.current?.abort();
      controllerRef.current = null;
      busyEpochRef.current = null;
      // 追加进行中切筛选：复位 loadingMore，否则新首屏完成后按钮永久禁用（2026-11-29 整改）
      setLoadingMore(false);
      setFilterState(next);
      nextCursorRef.current = null;
      setNextCursor(null);
      setItems([]);
      setError(null);
      setLoading(true);
      void fetchPage(null, false);
    },
    [fetchPage],
  );

  // 首次挂载拉取首屏（初始 state 已是 loading=true / error=null，
  // fetchPage 同步段不再 setState，避免 effect 内同步 setState 触发级联渲染）
  useEffect(() => {
    void fetchPage(null, false);
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (nextCursorRef.current === null || busyEpochRef.current !== null) return;
    setError(null);
    setLoadingMore(true);
    void fetchPage(nextCursorRef.current, true);
  }, [fetchPage]);

  /** 按失败上下文重试：追加失败保留已有列表重拉当前页，首屏失败清空重拉 */
  const retry = useCallback(() => {
    if (busyEpochRef.current !== null || !error) return;
    setError(null);
    if (error.append && error.cursor !== null) {
      setLoadingMore(true);
      void fetchPage(error.cursor, true);
      return;
    }
    nextCursorRef.current = null;
    setNextCursor(null);
    setItems([]);
    setLoading(true);
    void fetchPage(null, false);
  }, [error, fetchPage]);

  return {
    items,
    nextCursor,
    filter,
    loading,
    loadingMore,
    error,
    setFilter,
    loadMore,
    retry,
  };
}
