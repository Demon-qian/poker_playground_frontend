import { useCallback, useEffect, useRef, useState } from 'react';
import { listGameRecords, toGameRecordView, toGameTypeParam } from '@/api/game-records';
import type { GameRecordView, HistoryGameFilter } from '@/api/game-records';
import { ApiError } from '@/api/http';

/** 结构化错误：UI 展示 message（401 链路已由 api 层吸收，不会到达这里） */
export interface HistoryError {
  message: string;
}

/**
 * 历史记录游标分页状态机（前端应用层）：
 * - 筛选切换（setFilter）→ 重置列表并自动拉取首屏（useEffect 驱动）
 * - loadMore 用 next_cursor 追加；next_cursor 为 null 表示没有更多，按钮由 UI 隐藏
 * - 并发防护（代次化飞行锁，2026-11-29 狗粮修复 StrictMode 卡死）：
 *   busyEpochRef 记录当前飞行请求所属代次，重入直接忽略；
 *   筛选切换 / 卸载时中止请求并立即释放锁（不必等被中止的 fetch settle），
 *   否则 StrictMode「挂载→模拟卸载→再挂载」下第二次首屏请求会被旧锁挡掉、首屏永久卡死；
 *   finally 只释放自己代次的锁，迟到的旧请求 finally 不会清掉新请求的锁
 * - 请求代次（epoch）：筛选切换 +1，响应回来时代次不匹配即丢弃（旧响应不写进新筛选的列表）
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
  /** 请求代次：筛选切换 +1；响应回来时代次不匹配即丢弃 */
  const epochRef = useRef(0);
  /** 当前飞行请求的代次（null = 空闲）；finally 只释放自己代次的锁 */
  const busyEpochRef = useRef<number | null>(null);
  /** 当前筛选与游标的同步 ref（回调内读取，引用保持稳定） */
  const filterRef = useRef<HistoryGameFilter>('all');
  const nextCursorRef = useRef<number | null>(null);

  useEffect(() => {
    disposedRef.current = false;
    return () => {
      // 卸载：请求作废 + 立即释放锁（StrictMode 双挂载下重挂载的请求不被旧锁挡住）
      disposedRef.current = true;
      busyEpochRef.current = null;
      controllerRef.current?.abort();
    };
  }, []);

  /** 拉取一页并按代次落地（loadingMore 区分首屏与追加） */
  const fetchPage = useCallback(async (cursor: number | null, append: boolean) => {
    if (busyEpochRef.current !== null) return;
    const epoch = epochRef.current;
    busyEpochRef.current = epoch;
    const controller = new AbortController();
    controllerRef.current = controller;
    append ? setLoadingMore(true) : setLoading(true);
    setError(null);
    try {
      const page = await listGameRecords(
        { gameType: toGameTypeParam(filterRef.current), beforeId: cursor ?? undefined, limit: 20 },
        { signal: controller.signal },
      );
      if (disposedRef.current || controller.signal.aborted || epoch !== epochRef.current) return;
      const views = page.items.map(toGameRecordView);
      setItems((prev) => (append ? [...prev, ...views] : views));
      nextCursorRef.current = page.next_cursor;
      setNextCursor(page.next_cursor);
    } catch (e) {
      if (disposedRef.current || controller.signal.aborted || epoch !== epochRef.current) return;
      setError({
        message: e instanceof ApiError ? e.message : '加载历史记录失败，请稍后重试',
      });
    } finally {
      controllerRef.current = null;
      // 只释放自己代次的锁：代次已推进说明自己已被作废，不得清掉新请求的锁
      if (busyEpochRef.current === epoch) busyEpochRef.current = null;
      if (!disposedRef.current && !controller.signal.aborted) {
        append ? setLoadingMore(false) : setLoading(false);
      }
    }
  }, []);

  /** 筛选切换：代次 +1 使进行中的旧请求作废，重置列表后拉新首屏 */
  const setFilter = useCallback((next: HistoryGameFilter) => {
    if (filterRef.current === next) return;
    filterRef.current = next;
    epochRef.current += 1;
    controllerRef.current?.abort();
    busyEpochRef.current = null;
    setFilterState(next);
    nextCursorRef.current = null;
    setNextCursor(null);
    setItems([]);
    setError(null);
    setLoading(true);
    void fetchPage(null, false);
  }, [fetchPage]);

  // 首次挂载拉取首屏（StrictMode 双挂载安全：第二次执行时 inFlight 已被清理复位）
  useEffect(() => {
    void fetchPage(null, false);
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (nextCursorRef.current === null || busyEpochRef.current !== null) return;
    void fetchPage(nextCursorRef.current, true);
  }, [fetchPage]);

  /** 手动重试当前筛选的首屏（错误条用） */
  const retry = useCallback(() => {
    if (busyEpochRef.current !== null) return;
    nextCursorRef.current = null;
    setNextCursor(null);
    setItems([]);
    setLoading(true);
    void fetchPage(null, false);
  }, [fetchPage]);

  return { items, nextCursor, filter, loading, loadingMore, error, setFilter, loadMore, retry };
}
