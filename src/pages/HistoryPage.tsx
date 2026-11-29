import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/app/useAuth';
import { useGameHistory } from '@/features/history/useGameHistory';
import { listPlayerStats, toPlayerStatsView } from '@/api/stats';
import type { PlayerStatsView } from '@/api/stats';
import type { HistoryGameFilter } from '@/api/game-records';

const FILTERS: Array<{ value: HistoryGameFilter; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'blackjack', label: '21 点' },
  { value: 'running-fast', label: '跑得快' },
];

/** 结果徽标配色（win/lose/draw/未知） */
const RESULT_TONE: Record<string, string> = {
  win: 'bg-emerald-700 text-emerald-50',
  lose: 'bg-red-900 text-red-200',
  draw: 'bg-amber-800 text-amber-100',
  unknown: 'bg-slate-700 text-slate-200',
};

/** 统计卡片区：挂载时拉取一次（身份切换经父级 key 重挂载重新拉取）；失败可重试 */
function StatsCards() {
  const [stats, setStats] = useState<PlayerStatsView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** 重试代次：点击重试 +1 触发 effect 重拉 */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    listPlayerStats({}, { signal: controller.signal })
      .then((dtos) => {
        if (controller.signal.aborted) return;
        setStats(dtos.map(toPlayerStatsView));
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setError(e instanceof Error && e.message ? e.message : '统计加载失败');
      });
    return () => controller.abort();
  }, [attempt]);

  if (error) {
    return (
      <div
        className="flex flex-col items-center gap-2 rounded-lg border border-red-800 bg-red-950 px-4 py-3 text-sm text-red-300"
        role="alert"
      >
        <p>统计加载失败：{error}</p>
        <button
          onClick={() => setAttempt((a) => a + 1)}
          className="rounded-lg border border-red-400/60 bg-red-900/60 px-4 py-1.5 text-xs font-semibold text-red-100 transition-colors hover:bg-red-800"
        >
          重试
        </button>
      </div>
    );
  }
  if (!stats) {
    return <p className="text-sm text-emerald-400/70">统计加载中…</p>;
  }
  if (stats.length === 0) {
    return <p className="text-sm text-emerald-400/70">还没有对局，去大厅开一局吧</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" data-testid="stats-cards">
      {stats.map((stat) => (
        <section
          key={stat.gameType}
          className="flex flex-col gap-2 rounded-xl border border-emerald-800 bg-emerald-900 p-4"
        >
          <div className="flex items-baseline justify-between">
            <span className="font-semibold text-emerald-100">{stat.gameLabel}</span>
            <span className="text-sm font-bold text-emerald-300" data-testid="stat-win-rate">
              胜率 {stat.winRateText}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-emerald-200">
            <span>总局 <b className="text-white">{stat.totalGames}</b></span>
            <span>胜 <b className="text-emerald-300">{stat.winCount}</b></span>
            <span>负 <b className="text-red-300">{stat.loseCount}</b></span>
            <span>平 <b className="text-amber-300">{stat.drawCount}</b></span>
          </div>
        </section>
      ))}
    </div>
  );
}

/** 历史记录面板：筛选 + 游标分页列表（以 player.id 为 key 挂载，身份切换重置） */
function HistoryPanel() {
  const { items, nextCursor, filter, loading, loadingMore, error, setFilter, loadMore, retry } =
    useGameHistory();

  return (
    <div className="flex flex-col gap-4">
      {/* 筛选：切换即重置列表并拉新首屏 */}
      <div className="flex gap-2" data-testid="history-filters">
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            disabled={filter === value || loading}
            className={`rounded-lg border px-4 py-1.5 text-sm font-medium transition-colors ${
              filter === value
                ? 'border-emerald-500 bg-emerald-700 text-white'
                : 'border-emerald-700 text-emerald-200 hover:bg-emerald-900'
            } disabled:cursor-not-allowed`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div
          className="flex flex-col items-center gap-2 rounded-lg border border-red-800 bg-red-950 px-4 py-3 text-sm text-red-300"
          role="alert"
        >
          <p>{error.message}</p>
          <button
            onClick={retry}
            className="rounded-lg border border-red-400/60 bg-red-900/60 px-4 py-1.5 text-xs font-semibold text-red-100 transition-colors hover:bg-red-800"
          >
            重试
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-6 text-center text-sm text-emerald-400/70">记录加载中…</p>
      ) : items.length === 0 && !error ? (
        <p className="py-6 text-center text-sm text-emerald-400/70" data-testid="history-empty">
          暂无对局记录，去大厅开一局吧
        </p>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="history-list">
          {items.map((record) => (
            <li
              key={record.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-800 bg-emerald-900 px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span className="font-medium text-emerald-100">{record.gameLabel}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${RESULT_TONE[record.resultKind]}`}
                  data-testid={`result-badge-${record.id}`}
                >
                  {record.resultLabel}
                </span>
              </div>
              <div className="text-xs text-emerald-300/80">
                {record.startedAtText}
                {record.durationText && ` · 用时 ${record.durationText}`}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* 游标驱动的加载更多：next_cursor 为 null（没有更多）时隐藏 */}
      {!loading && !error && nextCursor !== null && (
        <button
          onClick={loadMore}
          disabled={loadingMore}
          className="mx-auto min-w-32 rounded-lg border border-emerald-600 px-5 py-2 text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loadingMore ? '加载中…' : '加载更多'}
        </button>
      )}
      {!loading && !error && nextCursor === null && items.length > 0 && (
        <p className="text-center text-xs text-emerald-400/60">已加载全部记录</p>
      )}
    </div>
  );
}

/** 历史与统计页（第五阶段成品：统计卡片 / 类型筛选 / 游标分页列表） */
export function HistoryPage() {
  const { status, player } = useAuth();

  if (status === 'booting') {
    return <p className="px-6 py-10 text-emerald-300">正在准备游客身份…</p>;
  }
  if (status === 'needs-login' || status === 'error') {
    return (
      <p className="px-6 py-10 text-emerald-300">
        会话不可用，请先
        <Link to="/login" className="underline">
          登录
        </Link>
      </p>
    );
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">历史与统计</h1>
        <span className="text-sm text-emerald-400">{player?.nickname}</span>
      </div>
      {/* 身份切换经 key 重挂载，统计与历史面板均重新拉取（2026-11-29 整改对齐） */}
      <StatsCards key={player?.id ?? 0} />
      <HistoryPanel key={`history-${player?.id ?? 0}`} />
    </div>
  );
}
