import type { PlayingCardModel } from '@/components/cards/types';

/** 手牌多选 key：一副牌内单张唯一（同点同花只有一张） */
export function cardKey(card: PlayingCardModel): string {
  return `${card.rank}-${card.suit}`;
}
