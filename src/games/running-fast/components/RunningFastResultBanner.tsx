import type { RunningFastView } from '@/api/running-fast';

const RESULT_LABEL: Record<
  NonNullable<RunningFastView['result']>,
  { text: string; tone: string }
> = {
  win: {
    text: '你赢了 🎉 最先出完手牌',
    tone: 'border-status-success/50 bg-status-success/10 text-status-success',
  },
  lose: {
    text: '你输了，电脑先出完了手牌',
    tone: 'border-red-400 bg-red-950/80 text-red-200',
  },
};

/** 结算横幅：终局展示结果并引导再来一局（role="status" 只包结果文案） */
export function RunningFastResultBanner({
  result,
  onRestart,
}: {
  result: NonNullable<RunningFastView['result']>;
  onRestart: () => void;
}) {
  const { text, tone } = RESULT_LABEL[result];
  return (
    <div
      data-testid="running-fast-result"
      className={`flex flex-col items-center gap-3 rounded-lg border px-4 py-4 ${tone}`}
    >
      <p className="text-lg font-bold" role="status">
        {text}
      </p>
      <button
        onClick={onRestart}
        className="rounded-lg border border-white/30 bg-white/10 px-5 py-1.5 text-sm font-semibold transition-colors hover:bg-white/20"
      >
        再来一局
      </button>
    </div>
  );
}
