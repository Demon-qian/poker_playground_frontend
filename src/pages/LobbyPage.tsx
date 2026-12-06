import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { getHealth } from '@/api/health';
import { useAuth } from '@/app/useAuth';
import { listGameRecords, toGameRecordView } from '@/api/game-records';
import type { GameRecordView } from '@/api/game-records';
import { listPlayerStats, toPlayerStatsView } from '@/api/stats';
import type { PlayerStatsView } from '@/api/stats';

type HealthState = 'checking' | 'ok' | 'down';

/** 结果徽标：文字 + 符号双重区分（不依赖颜色单一通道，2026-11-30 a11y 整改） */
const RESULT_BADGE: Record<
  string,
  { symbol: string; text: string; tone: string }
> = {
  win: {
    symbol: '✓',
    text: '胜利',
    tone: 'bg-status-success/15 text-status-success',
  },
  lose: {
    symbol: '✕',
    text: '失败',
    tone: 'bg-status-danger/15 text-status-danger',
  },
  draw: {
    symbol: '＝',
    text: '平局',
    tone: 'bg-status-warning/15 text-status-warning',
  },
  unknown: { symbol: '?', text: '未知', tone: 'bg-white/10 text-text-sub' },
};

function ResultBadge({ result }: { result: string }) {
  const badge = RESULT_BADGE[result] ?? RESULT_BADGE.unknown;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.tone}`}
    >
      <span aria-hidden="true">{badge.symbol}</span>
      {badge.text}
    </span>
  );
}

/** 游戏主题卡片：两款现有游戏（21 点 / 跑得快）——主题色全部引用语义 token，新增游戏时在此追加一张主题卡 */
const GAME_CARDS = [
  {
    to: '/blackjack',
    title: '21 点',
    tagline: '庄家对决 · 尽量接近 21 点而不爆牌',
    cta: '立即开始',
    panelClass:
      'border-game-bj-accent/40 bg-gradient-to-br from-panel-2 to-panel',
    accentClass: 'text-game-bj-accent',
    ctaClass: 'bg-game-bj-accent/90 text-arena-bg hover:bg-game-bj-accent',
  },
  {
    to: '/running-fast',
    title: '跑得快',
    tagline: '闪电快局 · 三人竞速率先出完',
    cta: '快速开始',
    panelClass:
      'border-game-rf-accent/40 bg-gradient-to-br from-game-rf-accent/10 to-panel',
    accentClass: 'text-game-rf-accent',
    ctaClass: 'bg-game-rf-accent/90 text-arena-bg hover:bg-game-rf-accent',
  },
] as const;

/** 后端健康状态（真实接口，保留 health-status 语义） */
function useHealth(): HealthState {
  const [health, setHealth] = useState<HealthState>('checking');
  useEffect(() => {
    const controller = new AbortController();
    getHealth({ signal: controller.signal })
      .then(() => setHealth('ok'))
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        if (e instanceof Error && e.name === 'AbortError') return;
        setHealth('down');
      });
    return () => controller.abort();
  }, []);
  return health;
}

/**
 * 数据区块三态（2026-11-30 整改）：pending（null）/ failed / loaded（数组，空数组才是真空态）。
 * effect 依赖 playerId：身份切换时中止旧请求、清空旧数据、重新拉取，防止串台。
 * 失败不静默吞掉：展示「加载失败」+ 重试按钮（attempt 代次驱动重拉）。
 * pending 重置时机（2026-12-02 lint 整改）：
 * - 身份切换 → 渲染期条件重置（React 官方「props 变化时重置 state」模式）；
 * - reload 重试 → 事件回调内重置；
 * 不在 effect 内同步 setState，避免 react-hooks set-state-in-effect 级联渲染。
 */
type DataState<T> =
  { status: 'pending' } | { status: 'failed' } | { status: 'loaded'; data: T };

function useRecentRecords(playerId: number | undefined): {
  state: DataState<GameRecordView[]>;
  reload: () => void;
} {
  const [state, setState] = useState<DataState<GameRecordView[]>>({
    status: 'pending',
  });
  const [attempt, setAttempt] = useState(0);
  const [prevPlayerId, setPrevPlayerId] = useState(playerId);
  if (playerId !== prevPlayerId) {
    setPrevPlayerId(playerId);
    setState({ status: 'pending' });
  }
  useEffect(() => {
    const controller = new AbortController();
    listGameRecords({ limit: 5 }, { signal: controller.signal })
      .then((page) => {
        if (controller.signal.aborted) return;
        setState({ status: 'loaded', data: page.items.map(toGameRecordView) });
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        if (e instanceof Error && e.name === 'AbortError') return;
        setState({ status: 'failed' });
      });
    return () => controller.abort();
  }, [playerId, attempt]);
  return {
    state,
    reload: () => {
      setState({ status: 'pending' });
      setAttempt((a) => a + 1);
    },
  };
}

/** 分游戏胜率（真实接口；三态与身份切换语义、pending 重置时机同上） */
function usePlayerStats(playerId: number | undefined): {
  state: DataState<PlayerStatsView[]>;
  reload: () => void;
} {
  const [state, setState] = useState<DataState<PlayerStatsView[]>>({
    status: 'pending',
  });
  const [attempt, setAttempt] = useState(0);
  const [prevPlayerId, setPrevPlayerId] = useState(playerId);
  if (playerId !== prevPlayerId) {
    setPrevPlayerId(playerId);
    setState({ status: 'pending' });
  }
  useEffect(() => {
    const controller = new AbortController();
    listPlayerStats({}, { signal: controller.signal })
      .then((dtos) => {
        if (controller.signal.aborted) return;
        setState({ status: 'loaded', data: dtos.map(toPlayerStatsView) });
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        if (e instanceof Error && e.name === 'AbortError') return;
        setState({ status: 'failed' });
      });
    return () => controller.abort();
  }, [playerId, attempt]);
  return {
    state,
    reload: () => {
      setState({ status: 'pending' });
      setAttempt((a) => a + 1);
    },
  };
}

/** 数据区块通用渲染：pending / failed（含重试）/ 真空态 / 内容 */
function DataGate<T extends readonly unknown[]>({
  state,
  onReload,
  pendingText,
  emptyText,
  children,
}: {
  state: DataState<T>;
  onReload: () => void;
  pendingText: string;
  emptyText: string;
  children: (data: T) => ReactNode;
}) {
  if (state.status === 'pending') {
    return <p className="py-3 text-sm text-emerald-400/70">{pendingText}</p>;
  }
  if (state.status === 'failed') {
    return (
      <div className="flex items-center justify-between gap-3 py-2">
        <p className="text-sm text-status-danger">加载失败</p>
        <button
          onClick={onReload}
          className="rounded-lg border border-white/10 px-3 py-1 text-xs text-text-sub transition-colors hover:bg-panel-2 hover:text-text-main"
        >
          重试
        </button>
      </div>
    );
  }
  if (state.data.length === 0) {
    return <p className="py-3 text-sm text-emerald-400/70">{emptyText}</p>;
  }
  return <>{children(state.data)}</>;
}

/** 游戏大厅（决策 2：首访自动获得游客身份，无需手动登录即可开局） */
export function LobbyPage() {
  const { status, player, isGuest, retryBoot } = useAuth();
  const health = useHealth();
  const playerId = player?.id;
  const recent = useRecentRecords(playerId);
  const statList = usePlayerStats(playerId);

  return (
    <div className="flex min-h-full flex-col">
      {/* Banner：品牌主视觉（纯 CSS 渐变 + 网格背景，不遮挡文字） */}
      <section className="arena-grid-bg relative overflow-hidden border-b border-white/5 bg-gradient-to-br from-panel via-arena-bg to-panel">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-tech-purple/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-tech-cyan/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-2 px-6 py-10 md:px-10">
          <p className="font-display text-xs tracking-[0.3em] text-tech-cyan">
            CYBERPUNK CARD ARENA
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
            Poker Playground
          </h1>
          <p className="text-sm text-text-sub">
            未来科技棋牌竞技平台 · 与朋友一起玩转经典牌局
          </p>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8">
        {/* 登录态提示（保留既有业务语义与 testid） */}
        <div className="mb-5 text-sm text-text-sub" data-testid="auth-status">
          {status === 'booting' && '正在为你准备游客身份…'}
          {status === 'error' && (
            <span>
              连接后端失败，
              <button
                onClick={retryBoot}
                className="underline hover:text-emerald-200"
              >
                重试
              </button>
            </span>
          )}
          {status === 'needs-login' && (
            <span>
              会话已失效，请
              <Link to="/login" className="underline hover:text-emerald-200">
                重新登录
              </Link>
            </span>
          )}
          {player && (
            <span>
              你好，{player.nickname}
              {isGuest && '（游客身份，战绩自动保存）'}
            </span>
          )}
        </div>

        {/* 三栏内容：中央（卡片 + 最近记录）+ 右栏（个人信息 + 胜率，≥1440 显示） */}
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="flex min-w-0 flex-col gap-6">
            {/* 热门游戏卡片（只渲染已实现的两款游戏） */}
            <div
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              data-testid="game-cards"
            >
              {GAME_CARDS.map((game) => (
                <Link
                  key={game.to}
                  to={game.to}
                  className={`group flex flex-col gap-3 rounded-card border p-5 transition hover:-translate-y-1 hover:shadow-lg ${game.panelClass}`}
                >
                  <span
                    className={`font-display text-xs tracking-widest ${game.accentClass}`}
                  >
                    CARD GAME
                  </span>
                  <div className="text-xl font-bold text-text-main">
                    {game.title}
                  </div>
                  <p className="text-sm text-text-sub">{game.tagline}</p>
                  <span
                    className={`mt-2 inline-flex w-fit items-center rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${game.ctaClass}`}
                  >
                    {game.cta}
                    <span
                      aria-hidden="true"
                      className="ml-1.5 transition-transform group-hover:translate-x-0.5"
                    >
                      →
                    </span>
                  </span>
                </Link>
              ))}
            </div>

            {/* 最近游戏记录（真实数据，三态：pending / failed+重试 / 空态 / 列表） */}
            <section className="rounded-card border border-white/5 bg-panel p-4">
              <h2 className="mb-3 text-sm font-semibold text-text-sub">
                最近游戏记录
              </h2>
              <DataGate
                state={recent.state}
                onReload={recent.reload}
                pendingText="记录加载中…"
                emptyText="暂无对局记录，选一款游戏开始你的第一局吧"
              >
                {(records) => (
                  <ul className="flex flex-col divide-y divide-white/5">
                    {records.map((record) => (
                      <li
                        key={record.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-medium text-text-main">
                            {record.gameLabel}
                          </span>
                          <ResultBadge result={record.resultKind} />
                        </div>
                        <span className="text-xs text-text-sub">
                          {record.startedAtText}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </DataGate>
            </section>

            {/* 后端连接状态（真实接口，保留语义） */}
            <p className="text-xs text-text-sub/70" data-testid="health-status">
              后端服务：
              {health === 'checking'
                ? '检测中…'
                : health === 'ok'
                  ? '已连接'
                  : '不可用'}
            </p>
          </div>

          {/* 右栏：≥1440 三栏显示，1280–1439 收起（规格：收右栏） */}
          <aside className="hidden min-w-0 flex-col gap-4 3xl:flex">
            <section className="rounded-card border border-white/5 bg-panel p-4">
              <h2 className="mb-3 text-sm font-semibold text-text-sub">
                个人信息
              </h2>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-panel-2 text-lg font-bold text-tech-cyan"
                >
                  {player ? player.nickname.slice(0, 1) : '?'}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text-main">
                    {player?.nickname ?? '未登录'}
                  </p>
                  <p className="text-xs text-text-sub">
                    {isGuest ? '游客身份' : '正式账号'}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-card border border-white/5 bg-panel p-4">
              <h2 className="mb-3 text-sm font-semibold text-text-sub">
                胜率一览
              </h2>
              <DataGate
                state={statList.state}
                onReload={statList.reload}
                pendingText="统计加载中…"
                emptyText="暂无对局数据"
              >
                {(stats) => (
                  <ul className="flex flex-col gap-3">
                    {stats.map((stat) => (
                      <li key={stat.gameType} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-text-main">
                            {stat.gameLabel}
                          </span>
                          <span className="font-bold text-tech-cyan">
                            {stat.winRateText}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-panel-2">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-tech-cyan to-tech-purple"
                            style={{
                              width: `${stat.winRatePercent ?? 0}%`,
                            }}
                          />
                        </div>
                        <span className="text-xs text-text-sub">
                          {stat.totalGames} 局 · 胜 {stat.winCount} · 负{' '}
                          {stat.loseCount}
                          {stat.drawCount > 0 && ` · 平 ${stat.drawCount}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </DataGate>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
