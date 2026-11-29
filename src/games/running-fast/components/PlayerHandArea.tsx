import { PlayingCard } from '@/components/cards/PlayingCard';
import type { PlayingCardModel } from '@/components/cards/types';

/** 手牌多选 key：一副牌内单张唯一（同点同花只有一张） */
export function cardKey(card: PlayingCardModel): string {
  return `${card.rank}-${card.suit}`;
}

/** 玩家手牌区：点击选中 / 取消（选中牌上浮 + 高亮），多选后由操作栏提交 */
export function PlayerHandArea({
  cards,
  selected,
  onToggle,
}: {
  cards: PlayingCardModel[];
  selected: ReadonlySet<string>;
  onToggle: (key: string) => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-950/60 px-3 py-1 text-sm font-medium text-emerald-200">
        你的手牌
        <span
          className="rounded-full bg-emerald-700 px-2 py-0.5 text-xs font-bold text-white"
          data-testid="player-hand-count"
        >
          {cards.length} 张
        </span>
      </span>
      <div className="flex min-h-16 flex-wrap items-end gap-2 pt-3">
        {cards.map((card, i) => {
          const key = cardKey(card);
          const isSelected = selected.has(key);
          return (
            <button
              key={`${key}-${i}`}
              type="button"
              aria-pressed={isSelected}
              aria-label={isSelected ? `取消选 ${card.rank}` : `选 ${card.rank}`}
              onClick={() => onToggle(key)}
              className={`rounded-md transition-transform duration-150 ${
                isSelected ? '-translate-y-3 ring-2 ring-amber-400' : 'hover:-translate-y-1'
              }`}
            >
              <PlayingCard rank={card.rank} suit={card.suit} />
            </button>
          );
        })}
        {cards.length === 0 && <span className="text-sm text-emerald-400/70">等待发牌…</span>}
      </div>
    </section>
  );
}
