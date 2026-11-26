import { useBlackjackGame } from '@/games/blackjack/hooks/useBlackjackGame';
import { Link } from 'react-router';
import { useAuth } from '@/app/useAuth';

/** 花色展示映射（后端契约字面量 → 符号），第三阶段 deck-suit 接入后替换 */
const SUIT_SYMBOL: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };

const RESULT_LABEL: Record<string, string> = { win: '你赢了 🎉', lose: '你输了', draw: '平局' };

function Hand({ cards }: { cards: Array<{ rank: string; suit: string }> }) {
  return (
    <span className="tracking-widest">
      {cards.map((c, i) => (
        <span key={`${c.rank}-${c.suit}-${i}`} className="mr-1">
          {SUIT_SYMBOL[c.suit] ?? c.suit}
          {c.rank}
        </span>
      ))}
    </span>
  );
}

/** 对局面板：以 player.id 为 key 挂载——身份切换（手动登录/被重注册）时强制重置对局，
 *  避免旧 sessionId 的后续操作作用于新身份 */
function BlackjackGamePanel() {
  const { phase, state, error, busy, start, act, reset } = useBlackjackGame();

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p className="rounded-lg border border-red-800 bg-red-950 px-4 py-2 text-sm text-red-300" role="alert">
          {error.message}
        </p>
      )}

      {phase === 'idle' && (
        <div className="flex flex-col items-center gap-3 py-8">
          <p className="text-emerald-300">挑战庄家，尽量接近 21 点而不爆牌</p>
          <button
            onClick={() => void start()}
            disabled={busy}
            className="rounded-lg bg-emerald-600 px-6 py-2 font-semibold hover:bg-emerald-500 disabled:opacity-50"
          >
            {busy ? '发牌中…' : '开始对局'}
          </button>
        </div>
      )}

      {state && (
        <div className="flex flex-col gap-4 rounded-xl border border-emerald-800 bg-emerald-900 p-6">
          <div className="flex justify-between text-sm">
            <span className="text-emerald-300">庄家{state.dealerScore !== null && `（${state.dealerScore} 点）`}</span>
            <Hand cards={state.dealerHand} />
          </div>
          <hr className="border-emerald-800" />
          <div className="flex justify-between text-sm">
            <span className="text-emerald-300">你（{state.playerScore} 点）</span>
            <Hand cards={state.playerHand} />
          </div>
          <p className="text-center text-lg font-semibold" data-testid="blackjack-result">
            {state.status === 'finished' && state.result
              ? RESULT_LABEL[state.result]
              : `你的回合（${state.playerScore} 点）`}
          </p>
          {state.status === 'player_turn' ? (
            <div className="flex justify-center gap-3">
              <button
                onClick={() => void act('hit')}
                disabled={busy}
                className="rounded-lg bg-emerald-600 px-5 py-2 font-semibold hover:bg-emerald-500 disabled:opacity-50"
              >
                要牌
              </button>
              <button
                onClick={() => void act('stand')}
                disabled={busy}
                className="rounded-lg border border-emerald-600 px-5 py-2 font-semibold hover:bg-emerald-800 disabled:opacity-50"
              >
                停牌
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                onClick={reset}
                className="rounded-lg border border-emerald-600 px-5 py-2 text-sm hover:bg-emerald-800"
              >
                再来一局
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** 21 点页面（最小可玩界面：牌面组件第三阶段 deck-suit 美化） */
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
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-10">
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
