/**
 * 扑克牌基础字面量类型（全站唯一出处，2026-11-29 整改收口）。
 *
 * 此前 api/blackjack.ts 自持 BlackjackRank/BlackjackSuit，UI 组件为渲染牌面
 * 不得不 import 契约类型，违反「契约类型不出 api 层」的既定口径。
 * 现改为：本文件定义基础字面量 → api 层引用并对齐后端契约 → UI 组件消费本类型，
 * 双向都不再跨界。
 */

/** 点数字面量（与后端 common/cards 的 Rank 对齐），未知点数由后端拒绝 */
export type CardRank =
  'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

/** 花色字面量：S 黑桃 / H 红桃 / D 方块 / C 梅花 */
export type CardSuit = 'S' | 'H' | 'D' | 'C';

/** 单张明牌结构（api 契约与 UI 渲染共用） */
export interface PlayingCardModel {
  rank: CardRank;
  suit: CardSuit;
}
