import type { BlackjackView } from '@/api/blackjack';

const RESULT_LABEL: Record<
  NonNullable<BlackjackView['result']>,
  { text: string; tone: string }
> = {
  win: {
    text: '你赢了 🎉',
    tone: 'border-status-success/50 bg-status-success/10 text-status-success',
  },
  lose: {
    text: '你输了',
    tone: 'border-status-danger/50 bg-status-danger/10 text-status-danger',
  },
  draw: {
    text: '平局',
    tone: 'border-status-warning/50 bg-status-warning/10 text-status-warning',
  },
};

/** 结算横幅：终局展示结果并引导再来一局（第六阶段 token 化） */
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
      className={`hud-panel flex flex-col items-center gap-3 rounded-panel px-4 py-4 ${tone}`}
    >
      {/* role="status" 只包结果文案（2026-11-29 整改）：读屏只播报结果，
          「再来一局」按钮不进入 live region，避免每次状态变化重复播报 */}
      <p className="text-lg font-bold" role="status">
        {text}
      </p>
      <button
        onClick={onRestart}
        className="rounded-lg border border-white/15 px-5 py-1.5 text-sm font-semibold transition-colors hover:bg-white/10"
      >
        再来一局
      </button>
    </div>
  );
}
