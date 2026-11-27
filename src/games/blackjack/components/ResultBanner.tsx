import type { BlackjackView } from '@/api/blackjack';

const RESULT_LABEL: Record<NonNullable<BlackjackView['result']>, { text: string; tone: string }> = {
  win: { text: '你赢了 🎉', tone: 'border-emerald-400 bg-emerald-800/80 text-emerald-100' },
  lose: { text: '你输了', tone: 'border-red-400 bg-red-950/80 text-red-200' },
  draw: { text: '平局', tone: 'border-amber-400 bg-amber-950/80 text-amber-100' },
};

/** 结算横幅：终局展示结果并引导再来一局 */
export function ResultBanner({
  result,
  onRestart,
}: {
  result: NonNullable<BlackjackView['result']>;
  onRestart: () => void;
}) {
  const { text, tone } = RESULT_LABEL[result];
  return (
    <div
      data-testid="blackjack-result"
      className={`flex flex-col items-center gap-3 rounded-lg border px-4 py-4 ${tone}`}
      role="status"
    >
      <p className="text-lg font-bold">{text}</p>
      <button
        onClick={onRestart}
        className="rounded-lg border border-white/30 bg-white/10 px-5 py-1.5 text-sm font-semibold transition-colors hover:bg-white/20"
      >
        再来一局
      </button>
    </div>
  );
}
