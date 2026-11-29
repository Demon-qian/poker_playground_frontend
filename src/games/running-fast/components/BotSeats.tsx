import { PlayingCard } from '@/components/cards/PlayingCard';
import type { RunningFastView } from '@/api/running-fast';

const BOT_LABEL: Record<'bot-1' | 'bot-2', string> = {
  'bot-1': '电脑 1',
  'bot-2': '电脑 2',
};

/** 电脑座位：进行中展示剩余牌数（少量牌背做视觉提示），终局揭示全部手牌 */
export function BotSeats({
  bots,
  revealedHands,
}: {
  bots: RunningFastView['bots'];
  revealedHands: RunningFastView['revealedHands'];
}) {
  return (
    <div className="grid grid-cols-2 gap-3" data-testid="bot-seats">
      {bots.map((bot) => (
        <section
          key={bot.botId}
          className="flex flex-col gap-2 rounded-xl border border-emerald-800 bg-emerald-900 p-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-emerald-200">{BOT_LABEL[bot.botId]}</span>
            <span
              className="rounded-full bg-emerald-700 px-2 py-0.5 text-xs font-bold text-white"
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
            <div className="flex min-h-10 items-center gap-1" aria-hidden="true">
              {Array.from({ length: Math.min(bot.remaining, 6) }, (_, i) => (
                <PlayingCard key={`back-${i}`} faceDown className="!h-10 !w-7" />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
