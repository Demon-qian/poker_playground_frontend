import { Link } from 'react-router';

/** 跑得快占位页（游戏界面为后续阶段实现） */
export function RunningFastPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-6 py-10">
      <h1 className="text-2xl font-bold">跑得快</h1>
      <p className="text-emerald-300">1 名真人玩家 VS 2 名电脑玩家 · 界面开发中</p>
      <Link to="/" className="text-sm text-emerald-400 underline hover:text-emerald-200">
        返回大厅
      </Link>
    </div>
  );
}
