import { useBlackjackGame } from '@/games/blackjack/hooks/useBlackjackGame';
import { ActionBar } from '@/games/blackjack/components/ActionBar';
import { HandArea } from '@/games/blackjack/components/HandArea';
import { ResultBanner } from '@/games/blackjack/components/ResultBanner';
import { Link } from 'react-router';
import { useAuth } from '@/app/useAuth';

/** 对局面板：以 player.id 为 key 挂载——身份切换（手动登录/被重注册）时强制重置对局，
 *  避免旧 sessionId 的后续操作作用于新身份 */
function BlackjackGamePanel({ nickname }: { nickname: string }) {
  const { phase, state, error, busy, start, act, reset } = useBlackjackGame();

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
        <section className="poker-table table-emblem table-dragon flex flex-col items-center justify-center gap-4 px-6 py-16">
          <p className="text-sm text-white/80">
            挑战庄家，尽量接近 21 点而不爆牌
          </p>
          <span className="cta-wrap inline-flex">
            <button
              onClick={() => void start()}
              disabled={busy}
              className="cta-chamfer min-w-32 bg-game-bj-accent/90 px-6 py-2 font-semibold text-arena-bg transition-colors hover:bg-game-bj-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? '发牌中…' : '开始对局'}
            </button>
          </span>
        </section>
      )}

      {state && (
        <>
          {/* 牌桌：庄家在上、玩家在下 */}
          <section className="poker-table table-emblem table-dragon relative px-6 py-8 md:px-10">
            <HandArea
              label="庄家"
              score={state.dealerScore}
              cards={state.dealerHand}
              hiddenCount={state.dealerHiddenCount}
              avatar={
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-tech-cyan/30 bg-panel-2 text-sm font-bold text-tech-cyan"
                >
                  庄
                </span>
              }
            />
            <div
              aria-hidden="true"
              className="my-6 flex items-center justify-center gap-2 text-xs tracking-[0.25em] text-white/40"
            >
              <span className="h-px w-16 bg-white/15" />
              BLACKJACK 21
              <span className="h-px w-16 bg-white/15" />
            </div>
            <HandArea
              label="你"
              score={state.playerScore}
              cards={state.playerHand}
            />
          </section>

          {state.status === 'player_turn' ? (
            <ActionBar
              busy={busy}
              onHit={() => void act('hit')}
              onStand={() => void act('stand')}
            />
          ) : state.result ? (
            <ResultBanner
              result={state.result}
              onRestart={() => {
                // 与跑得快页面统一（2026-11-30 整改）：reset + start 直接开新局
                reset();
                void start();
              }}
            />
          ) : (
            /* 终局脏 DTO 兜底（2026-11-29 整改）：finished 但 result 缺失时
               给出唯一出口，页面不再「既无操作栏也无结算横幅」卡死 */
            <div className="flex flex-col items-center gap-2 rounded-lg border border-status-warning/40 bg-status-warning/10 px-4 py-3">
              <p
                className="text-sm font-medium text-status-warning"
                role="status"
              >
                本局结算数据异常，请重新开局
              </p>
              <button
                onClick={reset}
                className="rounded-lg border border-status-warning/50 px-4 py-1.5 text-xs font-semibold text-status-warning transition-colors hover:bg-status-warning/15"
              >
                重新开局
              </button>
            </div>
          )}
        </>
      )}

      {/* 玩家昵称（座位身份锚点，屏幕阅读器可见性由上层标题承担） */}
      <p className="sr-only">当前玩家：{nickname}</p>
    </div>
  );
}

/** 21 点页面（第七阶段牌桌视觉：全息数字牌桌 / 庄家座位 / HUD 操作面板） */
export function BlackjackPage() {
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
          <h1 className="text-2xl font-bold">21 点</h1>
          <span className="font-display text-xs tracking-[0.25em] text-tech-cyan">
            BLACKJACK
          </span>
        </div>
        <span className="text-sm text-text-sub">
          {player?.nickname}
          {isGuest && '（游客）'}
        </span>
      </div>
      <BlackjackGamePanel
        key={player?.id ?? 0}
        nickname={player?.nickname ?? '玩家'}
      />
    </div>
  );
}
