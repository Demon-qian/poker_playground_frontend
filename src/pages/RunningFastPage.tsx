import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/app/useAuth';
import { useRunningFastGame } from '@/games/running-fast/hooks/useRunningFastGame';
import { BotSeats } from '@/games/running-fast/components/BotSeats';
import { TableArea } from '@/games/running-fast/components/TableArea';
import { PlayerHandArea } from '@/games/running-fast/components/PlayerHandArea';
import { cardKey } from '@/games/running-fast/utils/cardKey';
import { RunningFastResultBanner } from '@/games/running-fast/components/RunningFastResultBanner';
import type { PlayingCardModel } from '@/components/cards/types';

/** 对局面板：以 player.id 为 key 挂载——身份切换时强制重置对局（沿用 21 点模式） */
function RunningFastGamePanel({ nickname }: { nickname: string }) {
  const { phase, state, error, busy, start, act, reset } = useRunningFastGame();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  // 成功动作 / 重开局后清空选牌：state 引用变化即对局状态更新成功；
  // 400（压不起等）不会触发本分支，选牌保留供用户调整。
  // 采用 React 官方「props/state 变化时渲染期重置」模式（条件触发，非 effect），
  // 避免 effect 内同步 setState 造成级联渲染（react-hooks set-state-in-effect）
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    setSelected(new Set());
  }

  const toggle = (key: string) => {
    if (busy) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const play = () => {
    if (!state) return;
    const cards: PlayingCardModel[] = state.playerHand.filter((c) =>
      selected.has(cardKey(c)),
    );
    if (cards.length === 0) return;
    void act({ type: 'play', cards });
  };

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <div
          className="flex flex-col items-center gap-2 rounded-lg border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-status-danger"
          role="alert"
        >
          <p>{error.message}</p>
          {/* 对局失效（后端重启丢局，后端约定 404）：引导重新开局 */}
          {error.status === 404 && (
            <button
              onClick={() => {
                reset();
                void start();
              }}
              className="rounded-lg border border-status-danger/50 bg-status-danger/15 px-4 py-1.5 text-xs font-semibold text-status-danger transition-colors hover:bg-status-danger/25"
            >
              重新开局
            </button>
          )}
        </div>
      )}

      {phase === 'idle' && (
        <section className="poker-table table-emblem table-phoenix flex flex-col items-center justify-center gap-4 px-6 py-16">
          <p className="text-sm text-white/80">
            3＜4＜…＜A＜2，最先出完手牌者获胜
          </p>
          <span className="cta-wrap inline-flex">
            <button
              onClick={() => void start()}
              disabled={busy}
              className="cta-chamfer min-w-32 bg-game-rf-accent/90 px-6 py-2 font-semibold text-arena-bg transition-colors hover:bg-game-rf-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? '发牌中…' : '开始对局'}
            </button>
          </span>
        </section>
      )}

      {state && (
        <>
          <BotSeats
            bots={state.bots}
            revealedHands={state.revealedHands}
            activeSeat={state.table?.seat ?? null}
          />
          <TableArea table={state.table} freeTurn={state.freeTurn} />

          {/* 玩家座位条：头像 + 昵称 + 回合状态（player_turn 静态高亮，不用脉冲避免与「最新出牌」误读） */}
          <div
            className={`hud-panel flex items-center gap-3 rounded-card px-4 py-3 ${
              state.status === 'player_turn'
                ? 'border-tech-cyan/40 bg-panel-2/60'
                : ''
            }`}
          >
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-game-rf-accent/40 bg-panel-2 text-sm font-bold text-game-rf-accent"
            >
              {nickname.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text-main">
                {nickname}
              </p>
              <p className="text-xs text-text-sub">
                {state.status === 'finished'
                  ? '对局结束'
                  : state.freeTurn
                    ? '你的回合 · 自由出牌权'
                    : '等待你行动'}
              </p>
            </div>
            <span className="rounded-full bg-panel-2 px-2 py-0.5 text-xs font-bold text-text-sub">
              手牌 {state.playerHand.length} 张
            </span>
          </div>

          <PlayerHandArea
            cards={state.playerHand}
            selected={selected}
            onToggle={toggle}
            finished={state.status === 'finished'}
          />

          {state.status === 'player_turn' ? (
            <div className="hud-panel flex flex-col items-center gap-2 rounded-panel px-4 py-3">
              {state.freeTurn && (
                <p
                  className="text-xs font-medium text-status-warning"
                  data-testid="free-turn-hint"
                >
                  自由出牌权：必须出牌，不能过
                </p>
              )}
              <div className="flex gap-3">
                <span className="cta-wrap inline-flex">
                  <button
                    onClick={play}
                    disabled={busy || selected.size === 0}
                    className="cta-chamfer min-w-28 bg-game-rf-accent/90 px-5 py-2 font-semibold text-arena-bg transition-colors hover:bg-game-rf-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy
                      ? '出牌中…'
                      : selected.size > 0
                        ? `出牌（${selected.size}）`
                        : '出牌'}
                  </button>
                </span>
                <button
                  onClick={() => void act({ type: 'pass' })}
                  disabled={busy || state.freeTurn}
                  className="min-w-28 rounded-lg border border-white/15 px-5 py-2 font-semibold text-text-main transition-colors hover:bg-panel-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  过牌
                </button>
              </div>
            </div>
          ) : state.result ? (
            <RunningFastResultBanner
              result={state.result}
              onRestart={() => {
                // 与 404 分支行为一致（2026-11-29 整改）：reset + start 直接开新局
                reset();
                void start();
              }}
            />
          ) : (
            /* 终局脏 DTO 兜底（与 21 点整改口径一致）：finished 但 result 缺失时
               给出唯一出口，页面不再卡死 */
            <div className="flex flex-col items-center gap-2 rounded-lg border border-status-warning/40 bg-status-warning/10 px-4 py-3">
              <p
                className="text-sm font-medium text-status-warning"
                role="status"
              >
                本局结算数据异常，请重新开局
              </p>
              <button
                onClick={() => {
                  reset();
                  void start();
                }}
                className="rounded-lg border border-status-warning/50 px-4 py-1.5 text-xs font-semibold text-status-warning transition-colors hover:bg-status-warning/15"
              >
                重新开局
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** 跑得快页面（第七阶段牌桌视觉：三座位 / 全息数字牌桌 / HUD 操作面板 / 行动高亮） */
export function RunningFastPage() {
  const { status, isGuest, player } = useAuth();

  if (status === 'booting') {
    return <p className="px-6 py-10 text-tech-cyan">正在准备游客身份…</p>;
  }
  if (status === 'needs-login' || status === 'error') {
    return (
      <p className="px-6 py-10 text-tech-cyan">
        会话不可用，请先
        <Link to="/login" className="underline">
          登录
        </Link>
      </p>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 md:px-8">
      <div className="flex items-baseline justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">跑得快</h1>
          <span className="font-display text-xs tracking-[0.25em] text-game-rf-accent">
            RUNNING FAST
          </span>
        </div>
        <span className="text-sm text-text-sub">
          {player?.nickname}
          {isGuest && '（游客）'}
        </span>
      </div>
      <RunningFastGamePanel
        key={player?.id ?? 0}
        nickname={player?.nickname ?? '玩家'}
      />
    </div>
  );
}
