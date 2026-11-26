/**
 * 数据层：21 点 API（类型与后端 docs/api.md 契约对齐）。
 * 组件不直接调用这些函数，一律通过 src/games/blackjack/hooks/ 使用。
 */
import { apiFetch } from './http';

/** 牌面契约字面量（与后端 common/cards 的 Rank/Suit 对齐），未知点数/花色由后端拒绝 */
export type BlackjackRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

/** 花色：S 黑桃 / H 红桃 / D 方块 / C 梅花；UI 展示映射放在组件层，不在此处理 */
export type BlackjackSuit = 'S' | 'H' | 'D' | 'C';

export interface BlackjackCard {
  rank: BlackjackRank;
  suit: BlackjackSuit;
}

export interface BlackjackStateView {
  sessionId: string;
  status: 'player_turn' | 'finished';
  playerHand: BlackjackCard[];
  playerScore: number;
  /** 玩家回合为庄家明牌（1 张），终局为全部手牌 */
  dealerHand: BlackjackCard[];
  /** 终局才有值 */
  dealerScore: number | null;
  /** 终局才有值 */
  result: 'win' | 'lose' | 'draw' | null;
}

export type BlackjackAction = 'hit' | 'stand';

/** 开局（signal 用于 hook 卸载时中止请求） */
export function startBlackjackSession(opts: { signal?: AbortSignal } = {}): Promise<BlackjackStateView> {
  return apiFetch<BlackjackStateView>('/blackjack/sessions', {
    method: 'POST',
    signal: opts.signal,
  });
}

/** 提交操作（hit / stand），终局响应含 result 与双方最终牌面 */
export function playBlackjackAction(
  sessionId: string,
  action: BlackjackAction,
  opts: { signal?: AbortSignal } = {},
): Promise<BlackjackStateView> {
  return apiFetch<BlackjackStateView>(`/blackjack/sessions/${sessionId}/actions`, {
    method: 'POST',
    body: JSON.stringify({ action }),
    signal: opts.signal,
  });
}
