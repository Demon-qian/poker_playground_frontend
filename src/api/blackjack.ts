/**
 * 数据层：21 点 API（类型与后端 docs/api.md 契约对齐）。
 * 组件不直接调用这些函数，一律通过 features/blackjack/hooks/ 使用。
 */
import { apiFetch } from './http';

export interface BlackjackCard {
  rank: string;
  suit: string;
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

/** 开局 */
export function startBlackjackSession(): Promise<BlackjackStateView> {
  return apiFetch<BlackjackStateView>('/blackjack/sessions', { method: 'POST' });
}

/** 提交操作（hit / stand），终局响应含 result 与双方最终牌面 */
export function playBlackjackAction(
  sessionId: string,
  action: BlackjackAction,
): Promise<BlackjackStateView> {
  return apiFetch<BlackjackStateView>(`/blackjack/sessions/${sessionId}/actions`, {
    method: 'POST',
    body: JSON.stringify({ action }),
  });
}
