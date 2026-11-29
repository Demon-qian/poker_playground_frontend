import { PlayingCard } from '@/components/cards/PlayingCard';
import type { PlayingCardModel } from '@/components/cards/types';

/** 花色 → 中文名（aria 语义用，展示符号映射在 PlayingCard 封装层） */
const SUIT_NAME: Record<string, string> = {
  S: '黑桃',
  H: '红桃',
  D: '方块',
  C: '梅花',
};

/** 手牌多选 key：一副牌内单张唯一（同点同花只有一张） */
export function cardKey(card: PlayingCardModel): string {
  return `${card.rank}-${card.suit}`;
}

/** 玩家手牌区：点击选中 / 取消（选中牌上浮 + 高亮），多选后由操作栏提交 */
export function PlayerHandArea({
  cards,
  selected,
  onToggle,
  finished = false,
}: {
  cards: PlayingCardModel[];
  selected: ReadonlySet<string>;
  onToggle: (key: string) => void;
  /** 终局标记：手牌为空时展示「手牌已出完」而非「等待发牌…」（2026-11-29 整改） */
  finished?: boolean;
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
          const name = `${SUIT_NAME[card.suit] ?? card.suit}${card.rank}`;
          return (
            <button
              key={`${key}-${i}`}
              type="button"
              aria-pressed={isSelected}
              aria-label={isSelected ? `取消选 ${name}` : `选 ${name}`}
              onClick={() => onToggle(key)}
              className={`rounded-md transition-transform duration-150 ${
                isSelected ? '-translate-y-3 ring-2 ring-amber-400' : 'hover:-translate-y-1'
              }`}
            >
              <PlayingCard rank={card.rank} suit={card.suit} />
            </button>
          );
        })}
        {cards.length === 0 && (
          <span className="text-sm text-emerald-400/70" data-testid="hand-empty-hint">
            {finished ? '手牌已出完' : '等待发牌…'}
          </span>
        )}
      </div>
    </section>
  );
}
