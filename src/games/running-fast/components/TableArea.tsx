import { PlayingCard } from '@/components/cards/PlayingCard';
import type { RunningFastSeatId, RunningFastView } from '@/api/running-fast';

const SEAT_LABEL: Record<RunningFastSeatId, string> = {
  player: '你',
  'bot-1': '电脑 1',
  'bot-2': '电脑 2',
};

/** 桌面出牌区（第七阶段牌桌视觉）：全息数字牌桌 + HUD 出牌信息；table 为 null 时桌面为空 */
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
      className="poker-table table-emblem table-phoenix flex flex-col items-center gap-2 p-5"
      data-testid="table-area"
    >
      {table ? (
        <>
          <span className="hud-panel text-xs font-medium text-white/90">
            {freeTurn
              ? `上轮桌面 · ${SEAT_LABEL[table.seat]} 出的 ${table.kindLabel}（可出任意合法牌型）`
              : `${SEAT_LABEL[table.seat]} 出的 ${table.kindLabel}`}
          </span>
          <div
            className={`flex flex-wrap justify-center gap-1.5 py-1 ${freeTurn ? 'opacity-60' : ''}`}
          >
            {table.cards.map((card, i) => (
              <PlayingCard
                key={`${card.rank}-${card.suit}-${i}`}
                rank={card.rank}
                suit={card.suit}
              />
            ))}
          </div>
        </>
      ) : (
        <p className="py-3 text-sm text-white/70">桌面为空，等待出牌</p>
      )}
    </section>
  );
}
