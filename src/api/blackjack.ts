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

/**
 * UI 消费的视图模型：展示语义由 toBlackjackView 显式控制，
 * 契约类型（BlackjackStateView）不出 api 层，UI 组件只消费本类型。
 */
export interface BlackjackView {
  sessionId: string;
  status: 'player_turn' | 'finished';
  playerHand: BlackjackCard[];
  playerScore: number;
  /** 玩家回合为庄家明牌（1 张），暗牌以 dealerHiddenCount 计数，UI 渲染牌背 */
  dealerHand: BlackjackCard[];
  /** 庄家暗牌张数：玩家回合为 1，终局为 0（全部翻明） */
  dealerHiddenCount: number;
  /** 仅终局有值 */
  dealerScore: number | null;
  /** 仅终局有值 */
  result: 'win' | 'lose' | 'draw' | null;
}

/** DTO→视图模型映射（纯函数）：玩家回合庄家区只暴露明牌 + 暗牌计数，dealerScore/result 仅终局暴露 */
export function toBlackjackView(dto: BlackjackStateView): BlackjackView {
  const finished = dto.status === 'finished';
  return {
    sessionId: dto.sessionId,
    status: dto.status,
    playerHand: dto.playerHand,
    playerScore: dto.playerScore,
    // 防御：契约约定玩家回合庄家只回明牌 1 张；越界时按「首张明牌 + 其余暗牌」降级
    dealerHand: finished ? dto.dealerHand : dto.dealerHand.slice(0, 1),
    dealerHiddenCount: finished ? 0 : Math.max(dto.dealerHand.length - 1, 1),
    dealerScore: finished ? dto.dealerScore : null,
    result: finished ? dto.result : null,
  };
}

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
