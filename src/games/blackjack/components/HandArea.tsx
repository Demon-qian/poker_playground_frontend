import { PlayingCard } from '@/components/cards/PlayingCard';
import type { PlayingCardModel } from '@/components/cards/types';
import { ScoreBadge } from './ScoreBadge';
import type { ReactNode } from 'react';

/** 手牌区：座位（头像 + 点数徽标）+ 牌行（暗牌渲染牌背），新牌带发牌入场动画 */
export function HandArea({
  label,
  score,
  cards,
  hiddenCount = 0,
  avatar,
}: {
  label: string;
  score: number | null;
  /** 牌面模型（与 api 视图模型结构同源：components/cards/types.ts） */
  cards: PlayingCardModel[];
  /** 暗牌张数（庄家暗牌阶段 > 0） */
  hiddenCount?: number;
  /** 座位头像（视觉锚点，内容由调用方给） */
  avatar?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        {avatar}
        <ScoreBadge label={label} score={score} hidden={hiddenCount > 0} />
      </div>
      <div className="flex min-h-14 flex-wrap items-center gap-2 sm:min-h-18">
        {cards.map((card, i) => (
          <PlayingCard
            key={`${card.rank}-${card.suit}-${i}`}
            rank={card.rank}
            suit={card.suit}
            className="animate-card-deal"
          />
        ))}
        {Array.from({ length: hiddenCount }, (_, i) => (
          <PlayingCard
            key={`hole-${i}`}
            faceDown
            className="animate-card-deal"
          />
        ))}
        {cards.length === 0 && hiddenCount === 0 && (
          <span className="text-sm text-text-sub/70">等待发牌…</span>
        )}
      </div>
    </section>
  );
}
