import { PlayingCard } from '@/components/cards/PlayingCard';
import type { RunningFastSeatId, RunningFastView } from '@/api/running-fast';

const BOT_LABEL: Record<'bot-1' | 'bot-2', string> = {
  'bot-1': '电脑 1',
  'bot-2': '电脑 2',
};

/** 电脑座位：头像 + 剩余牌数（少量牌背做视觉提示），终局揭示全部手牌；
 *  最近出牌座位高亮脉冲（2026-11-30 牌桌视觉强化） */
export function BotSeats({
  bots,
  revealedHands,
  activeSeat,
}: {
  bots: RunningFastView['bots'];
  revealedHands: RunningFastView['revealedHands'];
  /** 最近出牌者（来自桌面区），命中的座位高亮 */
  activeSeat: RunningFastSeatId | null;
}) {
  return (
    <div className="grid grid-cols-2 gap-3" data-testid="bot-seats">
      {bots.map((bot) => {
        const active = activeSeat === bot.botId;
        return (
          <section
            key={bot.botId}
            className={`flex flex-col gap-2 rounded-card border p-3 transition-colors ${
              active
                ? 'border-tech-cyan/50 bg-panel-2'
                : 'border-white/5 bg-panel'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-panel-2 text-[10px] font-bold text-tech-purple"
                >
                  AI
                </span>
                <span className="text-sm font-medium text-text-main">
                  {BOT_LABEL[bot.botId]}
                </span>
                {active && (
                  <span className="rounded-full bg-tech-cyan/15 px-2 py-0.5 text-[10px] font-bold text-tech-cyan">
                    最新出牌
                  </span>
                )}
              </div>
              <span
                className="rounded-full bg-panel-2 px-2 py-0.5 text-xs font-bold text-text-sub"
                data-testid={`remaining-${bot.botId}`}
              >
                剩余 {bot.remaining} 张
              </span>
            </div>
            {revealedHands ? (
              <div
                role="group"
                aria-label={`${BOT_LABEL[bot.botId]}的手牌`}
                className="flex min-h-10 flex-wrap gap-1"
              >
                {revealedHands[bot.botId].map((card, i) => (
                  <PlayingCard
                    key={`${card.rank}-${card.suit}-${i}`}
                    rank={card.rank}
                    suit={card.suit}
                    className="!h-10 !w-7"
                  />
                ))}
              </div>
            ) : (
              <div
                className="flex min-h-10 items-center gap-1"
                aria-hidden="true"
              >
                {Array.from({ length: Math.min(bot.remaining, 6) }, (_, i) => (
                  <PlayingCard
                    key={`back-${i}`}
                    faceDown
                    className="!h-10 !w-7"
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
