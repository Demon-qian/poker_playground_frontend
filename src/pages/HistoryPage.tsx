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

/** 结果徽标配色（win/lose/draw/未知，第六阶段 token 化） */
const RESULT_TONE: Record<string, string> = {
  win: 'bg-status-success/15 text-status-success',
  lose: 'bg-status-danger/15 text-status-danger',
  draw: 'bg-status-warning/15 text-status-warning',
  unknown: 'bg-white/10 text-text-sub',
};

/** 结果条符号：与徽标文字双重区分（不依赖颜色单一通道） */
const RESULT_SYMBOL: Record<string, string> = {
  win: '✓',
  lose: '✕',
  draw: '＝',
  unknown: '?',
};

/** 统计卡片区：挂载时拉取一次（身份切换经父级 key 重挂载重新拉取）；失败可重试。
 * 错误清空在重试回调内完成（事件回调 setState 合规），
 * effect 内不做同步 setState，避免 react-hooks set-state-in-effect 级联渲染 */
function StatsCards() {
  const [stats, setStats] = useState<PlayerStatsView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** 重试代次：点击重试 +1 触发 effect 重拉 */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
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
        className="flex flex-col items-center gap-2 rounded-lg border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
        role="alert"
      >
        <p>统计加载失败：{error}</p>
        <button
          onClick={() => {
            setError(null);
            setAttempt((a) => a + 1);
          }}
          className="rounded-lg border border-status-danger/50 px-4 py-1.5 text-xs font-semibold text-status-danger transition-colors hover:bg-status-danger/15"
        >
          重试
        </button>
      </div>
    );
  }
  if (!stats) {
    return <p className="text-sm text-text-sub">统计加载中…</p>;
  }
  if (stats.length === 0) {
    return <p className="text-sm text-text-sub">还没有对局，去大厅开一局吧</p>;
  }
  return (
    <div
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      data-testid="stats-cards"
    >
      {stats.map((stat) => (
        <section
          key={stat.gameType}
          className="flex flex-col gap-2 rounded-card border border-white/5 bg-panel p-4"
        >
          <div className="flex items-baseline justify-between">
            <span className="font-semibold text-text-main">
              {stat.gameLabel}
            </span>
            <span
              className="text-sm font-bold text-tech-cyan"
              data-testid="stat-win-rate"
            >
              胜率 {stat.winRateText}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-sub">
            <span>
              总局 <b className="text-text-main">{stat.totalGames}</b>
            </span>
            <span>
              胜 <b className="text-status-success">{stat.winCount}</b>
            </span>
            <span>
              负 <b className="text-status-danger">{stat.loseCount}</b>
            </span>
            <span>
              平 <b className="text-status-warning">{stat.drawCount}</b>
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-panel-2">
            {/* 纯装饰进度条：胜率语义由文字承载（2026-11-30 收尾整改 aria-hidden） */}
            <div
              aria-hidden="true"
              className="h-full rounded-full bg-gradient-to-r from-tech-cyan to-tech-purple"
              style={{ width: `${stat.winRatePercent ?? 0}%` }}
            />
          </div>
        </section>
      ))}
    </div>
  );
}

/** 历史记录面板：结果条 + 筛选 + 游标分页列表（以 player.id 为 key 挂载，身份切换重置） */
function HistoryPanel() {
  const {
    items,
    nextCursor,
    filter,
    loading,
    loadingMore,
    error,
    setFilter,
    loadMore,
    retry,
  } = useGameHistory();

  return (
    <div className="flex flex-col gap-4">
      {/* 最近对局结果条（2026-11-30 收口：来自已加载首屏，最多 10 局；
          不循环拉全部分页、不展示连胜） */}
      {items.length > 0 && (
        <section
          className="rounded-card border border-white/5 bg-panel p-4"
          data-testid="history-trend"
        >
          <h2 className="mb-2 text-sm font-semibold text-text-sub">
            最近对局走势
            <span className="ml-2 text-xs font-normal text-text-sub/70">
              最新在左 · 最多 10 局
            </span>
          </h2>
          <div className="flex flex-wrap gap-1.5" aria-label="最近对局结果序列">
            {items.slice(0, 10).map((record) => (
              <span
                key={record.id}
                role="img"
                aria-label={`${record.gameLabel} ${record.resultLabel}`}
                title={`${record.gameLabel} · ${record.resultLabel}`}
                className={`flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold ${RESULT_TONE[record.resultKind]}`}
              >
                <span aria-hidden="true">
                  {RESULT_SYMBOL[record.resultKind]}
                </span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* 筛选：切换即重置列表并拉新首屏 */}
      <div className="flex gap-2" data-testid="history-filters">
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            disabled={filter === value || loading}
            className={`rounded-lg border px-4 py-1.5 text-sm font-medium transition-colors ${
              filter === value
                ? 'border-tech-cyan/50 bg-panel-2 text-tech-cyan'
                : 'border-white/10 text-text-sub hover:bg-panel-2 hover:text-text-main'
            } disabled:cursor-not-allowed`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div
          className="flex flex-col items-center gap-2 rounded-lg border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
          role="alert"
        >
          <p>{error.message}</p>
          <button
            onClick={retry}
            className="rounded-lg border border-status-danger/50 px-4 py-1.5 text-xs font-semibold text-status-danger transition-colors hover:bg-status-danger/15"
          >
            重试
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-6 text-center text-sm text-text-sub">记录加载中…</p>
      ) : items.length === 0 && !error ? (
        <p
          className="py-6 text-center text-sm text-text-sub"
          data-testid="history-empty"
        >
          暂无对局记录，去大厅开一局吧
        </p>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="history-list">
          {items.map((record) => (
            <li
              key={record.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/5 bg-panel px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span className="font-medium text-text-main">
                  {record.gameLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${RESULT_TONE[record.resultKind]}`}
                  data-testid={`result-badge-${record.id}`}
                >
                  <span aria-hidden="true">
                    {RESULT_SYMBOL[record.resultKind]}
                  </span>
                  {record.resultLabel}
                </span>
              </div>
              <div className="text-xs text-text-sub">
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
          className="mx-auto min-w-32 rounded-lg border border-white/10 px-5 py-2 text-sm font-semibold text-text-main transition-colors hover:bg-panel-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loadingMore ? '加载中…' : '加载更多'}
        </button>
      )}
      {!loading && !error && nextCursor === null && items.length > 0 && (
        <p className="text-center text-xs text-text-sub/70">已加载全部记录</p>
      )}
    </div>
  );
}

/** 历史与统计页（第六阶段数据中心化：统计卡片 / 走势结果条 / 类型筛选 / 游标分页列表） */
export function HistoryPage() {
  const { status, player } = useAuth();

  if (status === 'booting') {
    return <p className="px-6 py-10 text-text-sub">正在准备游客身份…</p>;
  }
  if (status === 'needs-login' || status === 'error') {
    return (
      <p className="px-6 py-10 text-text-sub">
        会话不可用，请先
        <Link to="/login" className="underline">
          登录
        </Link>
      </p>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:px-8">
      <div className="flex items-baseline justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">历史与统计</h1>
          <span className="font-display text-xs tracking-[0.25em] text-tech-cyan">
            HISTORY &amp; STATS
          </span>
        </div>
        <span className="text-sm text-text-sub">{player?.nickname}</span>
      </div>
      {/* 身份切换经 key 重挂载，统计与历史面板均重新拉取（2026-11-30 整改对齐） */}
      <StatsCards key={`stats-${player?.id ?? 0}`} />
      <HistoryPanel key={`history-${player?.id ?? 0}`} />
    </div>
  );
}
