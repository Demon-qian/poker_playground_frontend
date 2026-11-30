/** 点数徽标：玩家回合庄家点数不暴露，展示占位语义而非数字（第六阶段 token 化） */
export function ScoreBadge({
  label,
  score,
  hidden = false,
}: {
  label: string;
  score: number | null;
  /** true 时点数未知（庄家暗牌阶段），显示占位 */
  hidden?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-panel-2/80 px-3 py-1 text-sm font-medium text-text-main">
      <span>{label}</span>
      <span
        className="rounded-full bg-tech-cyan/15 px-2 py-0.5 text-xs font-bold text-tech-cyan"
        data-testid="score-badge"
      >
        {hidden || score === null ? '？' : `${score} 点`}
      </span>
    </span>
  );
}
