/**
 * 扑克牌公共组件（纯 CSS 渲染）。
 *
 * 架构决策 3 的回退实现（2026-11-27 定稿）：deck-suit@0.1.9 的 peer 依赖为
 * react@^18，与本项目 React 19 冲突，未经确认不强制混装，改用纯 CSS 牌面。
 * 薄封装边界不变：全站牌面渲染只允许走本组件，将来换库 / 回改其他渲染方案
 * 只改此文件，调用方（rank/suit props）不变。
 *
 * 依赖方向约定：本组件只收字符串 props，不 import 任何 api/ 契约类型；
 * 与后端字面量的对齐由调用方保证（api/blackjack.ts 的 Rank/Suit 类型）。
 */

/** 花色 → 符号 / 颜色映射，收口在本层（红色：♥ ♦，黑色：♠ ♣） */
const SUIT_DISPLAY: Record<string, { symbol: string; red: boolean }> = {
  S: { symbol: '♠', red: false },
  H: { symbol: '♥', red: true },
  D: { symbol: '♦', red: true },
  C: { symbol: '♣', red: false },
};

export interface PlayingCardProps {
  /** 点数字面量（与后端契约对齐：A 2-10 J Q K） */
  rank: string;
  /** 花色字面量（S 黑桃 / H 红桃 / D 方块 / C 梅花），未知花色降级为原样展示 */
  suit: string;
  /** 牌背（庄家暗牌）；默认正面 */
  faceDown?: boolean;
  /** 追加到根元素的类名（尺寸 / 动画由调用方按需覆盖） */
  className?: string;
}

/** 牌背：暗绿纹样，尺寸与正面一致 */
function CardBack({ className }: { className?: string }) {
  return (
    <div
      className={`flex h-14 w-10 items-center justify-center rounded-md border border-emerald-950/50 bg-emerald-950 shadow-md select-none sm:h-18 sm:w-13 ${className ?? ''}`}
      aria-label="暗牌"
    >
      <div className="h-9 w-6 rounded-sm border border-emerald-600/60 bg-[repeating-linear-gradient(45deg,#064e3b_0,#064e3b_3px,#065f46_3px,#065f46_6px)] sm:h-12 sm:w-8" />
    </div>
  );
}

/** 单张扑克牌（纯 CSS）：左上/右下点数 + 居中大花色符号 */
export function PlayingCard({ rank, suit, faceDown = false, className }: PlayingCardProps) {
  if (faceDown) return <CardBack className={className} />;

  const display = SUIT_DISPLAY[suit] ?? { symbol: suit || '?', red: false };
  const color = display.red ? 'text-red-600' : 'text-slate-900';

  return (
    <div
      className={`relative flex h-14 w-10 flex-col rounded-md border border-slate-300 bg-white p-1 shadow-md select-none sm:h-18 sm:w-13 ${className ?? ''}`}
    >
      <span className={`text-[10px] leading-none font-bold sm:text-xs ${color}`}>{rank}</span>
      <span className={`self-center text-base leading-none sm:text-xl ${color}`}>{display.symbol}</span>
      <span className={`rotate-180 self-end text-[10px] leading-none font-bold sm:text-xs ${color}`}>{rank}</span>
    </div>
  );
}
