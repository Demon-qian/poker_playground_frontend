/**
 * 扑克牌公共组件（纯 CSS 渲染）。
 *
 * 架构决策 3 的回退实现（2026-11-27 定稿）：deck-suit@0.1.9 的 peer 依赖为
 * react@^18，与本项目 React 19 冲突，未经确认不强制混装，改用纯 CSS 牌面。
 * 薄封装边界不变：全站牌面渲染只允许走本组件，将来换库 / 回改其他渲染方案
 * 只改此文件，调用方（rank/suit props）不变。
 *
 * 类型约定（2026-11-29 整改收口）：基础字面量类型移至 ./types.ts（全站唯一出处），
 * api 层引用它对齐后端契约；本组件 props 从宽泛 string 收紧为字面量联合，
 * 牌背（faceDown）时 rank/suit 可选，调用方不再传空串占位。
 *
 * 可访问性（2026-11-29 整改）：根元素 role="img" + aria-label（明牌如「黑桃A」、
 * 暗牌「暗牌」），角标点数/花色为纯装饰 aria-hidden，读屏只听语义标签。
 */

import type { CardRank, CardSuit } from './types';

/** 花色 → 符号 / 颜色 / 中文名映射，收口在本层（红色：♥ ♦，黑色：♠ ♣） */
const SUIT_DISPLAY: Record<CardSuit, { symbol: string; red: boolean; name: string }> = {
  S: { symbol: '♠', red: false, name: '黑桃' },
  H: { symbol: '♥', red: true, name: '红桃' },
  D: { symbol: '♦', red: true, name: '方块' },
  C: { symbol: '♣', red: false, name: '梅花' },
};

/** 可辨识联合：明牌必须给 rank/suit；牌背无需（且不接受的空串占位已移除） */
export interface FaceUpCardProps {
  faceDown?: false;
  /** 点数字面量（与后端契约对齐：A 2-10 J Q K） */
  rank: CardRank;
  /** 花色字面量（S 黑桃 / H 红桃 / D 方块 / C 梅花） */
  suit: CardSuit;
  /** 追加到根元素的类名（尺寸 / 动画由调用方按需覆盖） */
  className?: string;
}

export interface FaceDownCardProps {
  faceDown: true;
  /** 牌背不展示点数/花色，可不传 */
  rank?: CardRank;
  suit?: CardSuit;
  className?: string;
}

export type PlayingCardProps = FaceUpCardProps | FaceDownCardProps;

/** 牌背：深色面板底 + 科技青电路斜纹（2026-12-02 第七阶段霓虹化），尺寸与正面一致 */
function CardBack({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="暗牌"
      className={`flex h-14 w-10 items-center justify-center rounded-md border border-tech-cyan/40 bg-panel-2 shadow-[0_0_10px_rgba(0,229,255,0.15)] select-none sm:h-18 sm:w-13 ${className ?? ''}`}
    >
      <div className="h-9 w-6 rounded-sm border border-tech-cyan/50 bg-[repeating-linear-gradient(45deg,rgba(0,229,255,0.10)_0,rgba(0,229,255,0.10)_3px,transparent_3px,transparent_6px)] sm:h-12 sm:w-8" />
    </div>
  );
}

/** 单张扑克牌（纯 CSS）：左上/右下点数 + 居中大花色符号 */
export function PlayingCard(props: PlayingCardProps) {
  if (props.faceDown) return <CardBack className={props.className} />;

  const { rank, suit, className } = props;
  // 防御：类型已收紧，此处仅兜运行时异常（如调试工具注入非法值），不再静默透传
  const display = SUIT_DISPLAY[suit] ?? { symbol: '?', red: false, name: '' };
  const color = display.red ? 'text-red-600' : 'text-slate-900';

  return (
    <div
      role="img"
      aria-label={`${display.name}${rank}`}
      className={`relative flex h-14 w-10 flex-col rounded-md border border-tech-cyan/25 bg-gradient-to-b from-white to-slate-100 p-1 shadow-[0_0_10px_rgba(0,229,255,0.18),0_4px_12px_rgba(0,0,0,0.35)] select-none sm:h-18 sm:w-13 ${className ?? ''}`}
    >
      <span
        aria-hidden="true"
        className={`text-[10px] leading-none font-bold [text-shadow:0_0_6px_rgba(0,229,255,0.25)] sm:text-xs ${color}`}
      >
        {rank}
      </span>
      <span
        aria-hidden="true"
        className={`self-center text-base leading-none [text-shadow:0_0_6px_rgba(0,229,255,0.25)] sm:text-xl ${color}`}
      >
        {display.symbol}
      </span>
      <span
        aria-hidden="true"
        className={`rotate-180 self-end text-[10px] leading-none font-bold [text-shadow:0_0_6px_rgba(0,229,255,0.25)] sm:text-xs ${color}`}
      >
        {rank}
      </span>
    </div>
  );
}
