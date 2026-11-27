/** 操作栏：要牌 / 停牌（请求进行中禁用防连点） */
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
    <div className="flex flex-wrap justify-center gap-3">
      <button
        onClick={onHit}
        disabled={busy}
        className="min-w-28 rounded-lg bg-emerald-600 px-5 py-2 font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        要牌
      </button>
      <button
        onClick={onStand}
        disabled={busy}
        className="min-w-28 rounded-lg border border-emerald-600 px-5 py-2 font-semibold text-emerald-100 transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        停牌
      </button>
    </div>
  );
}
