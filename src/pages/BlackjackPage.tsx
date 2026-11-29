import { useBlackjackGame } from '@/games/blackjack/hooks/useBlackjackGame';
import { ActionBar } from '@/games/blackjack/components/ActionBar';
import { HandArea } from '@/games/blackjack/components/HandArea';
import { ResultBanner } from '@/games/blackjack/components/ResultBanner';
import { Link } from 'react-router';
import { useAuth } from '@/app/useAuth';

/** 对局面板：以 player.id 为 key 挂载——身份切换（手动登录/被重注册）时强制重置对局，
 *  避免旧 sessionId 的后续操作作用于新身份 */
function BlackjackGamePanel() {
  const { phase, state, error, busy, start, act, reset } = useBlackjackGame();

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
          <p className="text-emerald-300">挑战庄家，尽量接近 21 点而不爆牌</p>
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
        <div className="flex flex-col gap-5 rounded-xl border border-emerald-800 bg-emerald-900 p-4 sm:p-6">
          <HandArea
            label="庄家"
            score={state.dealerScore}
            cards={state.dealerHand}
            hiddenCount={state.dealerHiddenCount}
          />
          <hr className="border-emerald-800" />
          <HandArea label="你" score={state.playerScore} cards={state.playerHand} />
          {state.status === 'player_turn' ? (
            <ActionBar busy={busy} onHit={() => void act('hit')} onStand={() => void act('stand')} />
          ) : state.result ? (
            <ResultBanner result={state.result} onRestart={reset} />
          ) : (
            /* 终局脏 DTO 兜底（2026-11-29 整改）：finished 但 result 缺失时
               给出唯一出口，页面不再「既无操作栏也无结算横幅」卡死 */
            <div className="flex flex-col items-center gap-2 rounded-lg border border-amber-500/60 bg-amber-950/60 px-4 py-3">
              <p className="text-sm font-medium text-amber-200" role="status">
                本局结算数据异常，请重新开局
              </p>
              <button
                onClick={reset}
                className="rounded-lg border border-amber-400/60 bg-amber-900/60 px-4 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-800"
              >
                重新开局
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** 21 点页面（第三阶段成品观感：真牌面 / 点数徽标 / 结算横幅 / 轻量动画） */
export function BlackjackPage() {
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
        <h1 className="text-2xl font-bold">21 点</h1>
        <span className="text-sm text-emerald-400">
          {player?.nickname}
          {isGuest && '（游客）'}
        </span>
      </div>
      <BlackjackGamePanel key={player?.id ?? 0} />
    </div>
  );
}
