import { PlayingCard } from '@/components/cards/PlayingCard';
import type { RunningFastSeatId, RunningFastView } from '@/api/running-fast';

const SEAT_LABEL: Record<RunningFastSeatId, string> = {
  player: '你',
  'bot-1': '电脑 1',
  'bot-2': '电脑 2',
};

/** 桌面出牌区：展示待压制的牌与出牌者 / 牌型文案；table 为 null 时桌面为空 */
export function TableArea({
  table,
  freeTurn = false,
}: {
  table: RunningFastView['table'];
  /** 自由出牌权：桌面有牌时它只是「上轮桌面」，不再是压制目标（2026-11-29 整改） */
  freeTurn?: boolean;
}) {
  return (
    <section
      className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-emerald-700 bg-emerald-950/60 p-4"
      data-testid="table-area"
    >
      {table ? (
        <>
          <span className="text-xs font-medium text-emerald-400">
            {freeTurn
              ? `上轮桌面 · ${SEAT_LABEL[table.seat]} 出的 ${table.kindLabel}（可出任意合法牌型）`
              : `${SEAT_LABEL[table.seat]} 出的 ${table.kindLabel}`}
          </span>
          <div className={`flex flex-wrap justify-center gap-1.5 ${freeTurn ? 'opacity-60' : ''}`}>
            {table.cards.map((card, i) => (
              <PlayingCard key={`${card.rank}-${card.suit}-${i}`} rank={card.rank} suit={card.suit} />
            ))}
          </div>
        </>
      ) : (
        <p className="py-2 text-sm text-emerald-400/80">桌面为空，等待出牌</p>
      )}
    </section>
  );
}
