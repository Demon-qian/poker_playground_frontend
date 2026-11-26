import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getHealth } from '@/api/health';
import { useAuth } from '@/app/useAuth';

type HealthState = 'checking' | 'ok' | 'down';

/** 游戏大厅（决策 2：首访自动获得游客身份，无需手动登录即可开局） */
export function LobbyPage() {
  const { status, player, isGuest, retryBoot } = useAuth();
  const [health, setHealth] = useState<HealthState>('checking');

  useEffect(() => {
    const controller = new AbortController();
    getHealth({ signal: controller.signal })
      .then(() => setHealth('ok'))
      .catch((e: unknown) => {
        // 401 链路已由 api 层收口，这里只关心网络/服务不可用
        if (controller.signal.aborted) return;
        if (e instanceof Error && e.name === 'AbortError') return;
        setHealth('down');
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-6 py-10">
      <h1 className="text-4xl font-bold tracking-tight">Poker Playground</h1>
      <p className="text-emerald-300">扑克游戏集合 · 与朋友一起玩转经典牌局</p>

      <div className="text-sm text-emerald-400" data-testid="auth-status">
        {status === 'booting' && '正在为你准备游客身份…'}
        {status === 'error' && (
          <span>
            连接后端失败，
            <button onClick={retryBoot} className="underline hover:text-emerald-200">
              重试
            </button>
          </span>
        )}
        {status === 'needs-login' && (
          <span>
            会话已失效，请
            <Link to="/login" className="underline hover:text-emerald-200">
              重新登录
            </Link>
          </span>
        )}
        {player && (
          <span>
            你好，{player.nickname}
            {isGuest && '（游客身份，战绩自动保存）'}
          </span>
        )}
      </div>

      <div className="flex gap-4" data-testid="game-cards">
        <Link
          to="/blackjack"
          className="rounded-xl border border-emerald-700 bg-emerald-900 px-6 py-4 transition hover:border-emerald-500"
        >
          <div className="text-lg font-semibold">21 点</div>
          <div className="text-sm text-emerald-400">单人 VS 庄家 · 可玩</div>
        </Link>
        <Link
          to="/running-fast"
          className="rounded-xl border border-emerald-700 bg-emerald-900 px-6 py-4 transition hover:border-emerald-500"
        >
          <div className="text-lg font-semibold">跑得快</div>
          <div className="text-sm text-emerald-400">1 V 2 电脑 · 计划中</div>
        </Link>
      </div>

      <Link to="/history" className="text-sm text-emerald-400 underline hover:text-emerald-200">
        查看历史战绩
      </Link>

      <p className="text-xs text-emerald-600" data-testid="health-status">
        后端服务：{health === 'checking' ? '检测中…' : health === 'ok' ? '已连接' : '不可用'}
      </p>
    </div>
  );
}
