import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { useAuth } from './useAuth';
import { BlackjackPage } from '@/pages/BlackjackPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { LobbyPage } from '@/pages/LobbyPage';
import { LoginPage } from '@/pages/LoginPage';
import { RunningFastPage } from '@/pages/RunningFastPage';

const STATUS_LABEL: Record<string, string> = {
  booting: '登录中…',
  guest: '游客',
  authenticated: '已登录',
  'needs-login': '会话失效',
  error: '连接失败',
};

/** 顶部导航：登录态展示，登录/注册详情在 /login 页 */
function Nav() {
  const { status, player } = useAuth();
  const label = player?.nickname ?? STATUS_LABEL[status] ?? '未登录';
  return (
    <nav className="flex items-center justify-between border-b border-emerald-800 bg-emerald-950 px-6 py-3">
      <Link to="/" className="font-bold text-emerald-100">
        Poker Playground
      </Link>
      <div className="flex items-center gap-4 text-sm">
        <Link to="/blackjack" className="text-emerald-300 hover:text-emerald-100">
          21 点
        </Link>
        <Link to="/running-fast" className="text-emerald-300 hover:text-emerald-100">
          跑得快
        </Link>
        <Link to="/history" className="text-emerald-300 hover:text-emerald-100">
          战绩
        </Link>
        <Link
          to="/login"
          className="rounded-lg border border-emerald-700 px-3 py-1 text-emerald-200 hover:bg-emerald-900"
        >
          {label}
        </Link>
      </div>
    </nav>
  );
}

/** 集中路由表（决策 1：BrowserRouter + library 模式，不用 loader/framework） */
export function AppRouter() {
  return (
    <BrowserRouter>
      <div className="flex min-h-svh flex-col bg-emerald-950 text-emerald-50">
        <Nav />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<LobbyPage />} />
            <Route path="/blackjack" element={<BlackjackPage />} />
            <Route path="/running-fast" element={<RunningFastPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<LobbyPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
