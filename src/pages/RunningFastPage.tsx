import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/app/useAuth';
import { useRunningFastGame } from '@/games/running-fast/hooks/useRunningFastGame';
import { BotSeats } from '@/games/running-fast/components/BotSeats';
import { TableArea } from '@/games/running-fast/components/TableArea';
import { PlayerHandArea, cardKey } from '@/games/running-fast/components/PlayerHandArea';
import { RunningFastResultBanner } from '@/games/running-fast/components/RunningFastResultBanner';
import type { PlayingCardModel } from '@/components/cards/types';

/** 对局面板：以 player.id 为 key 挂载——身份切换时强制重置对局（沿用 21 点模式） */
function RunningFastGamePanel() {
  const { phase, state, error, busy, start, act, reset } = useRunningFastGame();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  // 成功动作 / 重开局后清空选牌：state 引用变化即对局状态更新成功；
  // 400（压不起等）不会触发本 effect，选牌保留供用户调整
  useEffect(() => {
    setSelected(new Set());
  }, [state]);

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
    const cards: PlayingCardModel[] = state.playerHand.filter((c) => selected.has(cardKey(c)));
    if (cards.length === 0) return;
    void act({ type: 'play', cards });
  };

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <div
          className="flex flex-col items-center gap-2 rounded-lg border border-red-800 bg-red-950 px-4 py-3 text-sm text-red-300"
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
              className="rounded-lg border border-red-400/60 bg-red-900/60 px-4 py-1.5 text-xs font-semibold text-red-100 transition-colors hover:bg-red-800"
            >
              重新开局
            </button>
          )}
        </div>
      )}

      {phase === 'idle' && (
        <div className="flex flex-col items-center gap-3 py-8">
          <p className="text-emerald-300">3＜4＜…＜A＜2，最先出完手牌者获胜</p>
          <button
            onClick={() => void start()}
            disabled={busy}
            className="min-w-32 rounded-lg bg-emerald-600 px-6 py-2 font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? '发牌中…' : '开始对局'}
          </button>
        </div>
      )}

      {state && (
        <>
          <BotSeats bots={state.bots} revealedHands={state.revealedHands} />
          <TableArea table={state.table} freeTurn={state.freeTurn} />
          <PlayerHandArea
            cards={state.playerHand}
            selected={selected}
            onToggle={toggle}
            finished={state.status === 'finished'}
          />

          {state.status === 'player_turn' ? (
            <div className="flex flex-col items-center gap-2">
              {state.freeTurn && (
                <p className="text-xs font-medium text-amber-300" data-testid="free-turn-hint">
                  自由出牌权：必须出牌，不能过
                </p>
              )}
              <div className="flex gap-3">
                <button
                  onClick={play}
                  disabled={busy || selected.size === 0}
                  className="min-w-28 rounded-lg bg-emerald-600 px-5 py-2 font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? '出牌中…' : selected.size > 0 ? `出牌（${selected.size}）` : '出牌'}
                </button>
                <button
                  onClick={() => void act({ type: 'pass' })}
                  disabled={busy || state.freeTurn}
                  className="min-w-28 rounded-lg border border-emerald-600 px-5 py-2 font-semibold text-emerald-100 transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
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
            <div className="flex flex-col items-center gap-2 rounded-lg border border-amber-500/60 bg-amber-950/60 px-4 py-3">
              <p className="text-sm font-medium text-amber-200" role="status">
                本局结算数据异常，请重新开局
              </p>
              <button
                onClick={() => {
                  reset();
                  void start();
                }}
                className="rounded-lg border border-amber-400/60 bg-amber-900/60 px-4 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-800"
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

/** 跑得快页面（第四阶段成品：三座位布局 / 多选出牌 / 电脑行动展示 / 终局揭示） */
export function RunningFastPage() {
  const { status, isGuest, player } = useAuth();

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
        <h1 className="text-2xl font-bold">跑得快</h1>
        <span className="text-sm text-emerald-400">
          {player?.nickname}
          {isGuest && '（游客）'}
        </span>
      </div>
      <RunningFastGamePanel key={player?.id ?? 0} />
    </div>
  );
}
