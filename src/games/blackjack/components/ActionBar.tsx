/** 操作栏（HUD 面板）：要牌 / 停牌（请求进行中禁用防连点；第六阶段 token 化） */
export function ActionBar({
  busy,
  onHit,
  onStand,
}: {
  busy: boolean;
  onHit: () => void;
  onStand: () => void;
}) {
  return (
    <div className="hud-panel flex flex-wrap justify-center gap-3 rounded-panel px-5 py-3">
      <span className="cta-wrap inline-flex">
        <button
          onClick={onHit}
          disabled={busy}
          className="cta-chamfer min-w-28 bg-game-bj-accent/90 px-5 py-2 font-semibold text-arena-bg transition-colors hover:bg-game-bj-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          要牌
        </button>
      </span>
      <button
        onClick={onStand}
        disabled={busy}
        className="min-w-28 rounded-lg border border-white/15 px-5 py-2 font-semibold text-text-main transition-colors hover:bg-panel-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        停牌
      </button>
    </div>
  );
}
