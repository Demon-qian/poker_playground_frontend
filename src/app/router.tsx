import type { ReactNode } from 'react';
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from 'react-router';
import { motion, MotionConfig } from 'framer-motion';
import { useAuth } from './useAuth';
import { CursorFx } from './CursorFx';
import { BlackjackPage } from '@/pages/BlackjackPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { LobbyPage } from '@/pages/LobbyPage';
import { LoginPage } from '@/pages/LoginPage';
import { RunningFastPage } from '@/pages/RunningFastPage';

const STATUS_LABEL: Partial<Record<string, string>> = {
  booting: '登录中…',
  guest: '游客',
  authenticated: '已登录',
  'needs-login': '会话失效',
  error: '连接失败',
};

/** 侧边导航项（只收录真实存在的页面——排行榜 / 设置等无后端无页面，不渲染） */
const NAV_ITEMS = [
  { to: '/', label: '首页', end: true },
  { to: '/blackjack', label: '21 点' },
  { to: '/running-fast', label: '跑得快' },
  { to: '/history', label: '历史战绩' },
] as const;

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return [
    'block rounded-lg px-3 py-2 text-sm font-medium transition-colors',
    isActive
      ? 'bg-panel-2 text-tech-cyan'
      : 'text-text-sub hover:bg-panel-2 hover:text-text-main',
  ].join(' ');
}

/** 全局壳（导出供测试：登录入口可达性等）——侧边导航（≥1024 常驻）+ 顶条（用户区 / 窄屏水平链接） */
export function Shell({ children }: { children: ReactNode }) {
  const { status, player, isGuest } = useAuth();
  const location = useLocation();
  const label = player?.nickname ?? STATUS_LABEL[status] ?? '未登录';

  return (
    <div className="flex min-h-svh bg-arena-bg text-text-main">
      {/* 光标氛围层（第九阶段）：光晕跟随 + 面板聚光，不拦截事件 */}
      <CursorFx />
      {/* 侧边导航：≥1024 显示；品牌 + 真实页面导航 */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-white/5 bg-panel md:flex">
        <Link
          to="/"
          className="flex flex-col gap-0.5 border-b border-white/5 px-5 py-5 hover:opacity-90"
        >
          <span className="font-display text-base font-bold tracking-wide text-tech-cyan">
            POKER PLAYGROUND
          </span>
          <span className="text-xs text-text-sub">未来科技棋牌竞技平台</span>
        </Link>
        <nav className="flex flex-col gap-1 p-3">
          {NAV_ITEMS.map(({ to, label: itemLabel, ...rest }) => (
            <NavLink key={to} to={to} className={navLinkClass} {...rest}>
              {itemLabel}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-5 pb-5 text-xs text-text-sub/60">
          Poker Playground 2.0
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* 顶条：窄屏水平导航（<1024）+ 右侧用户区 */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 bg-panel px-4 py-2.5 md:px-6">
          {/* 窄屏品牌 + 水平导航（侧栏隐藏时显示） */}
          <div className="flex items-center gap-3 md:hidden">
            <Link
              to="/"
              className="font-display text-sm font-bold text-tech-cyan"
            >
              POKER PLAYGROUND
            </Link>
            {NAV_ITEMS.map(({ to, label: itemLabel }) => (
              <Link
                key={to}
                to={to}
                className="text-xs text-text-sub hover:text-text-main"
              >
                {itemLabel}
              </Link>
            ))}
          </div>
          {/* 用户区：主展示 = 昵称（游客可点击进入绑定账号页），辅助标识 = 头像（2026-11-30 整改去重） */}
          <div className="ml-auto flex items-center gap-2.5">
            {player ? (
              <>
                <Link
                  to="/login"
                  title={isGuest ? '绑定正式账号' : '账号管理'}
                  className="text-sm text-text-main transition-colors hover:text-tech-cyan"
                >
                  {label}
                </Link>
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-panel-2 text-sm font-bold text-tech-cyan"
                >
                  {player.nickname.slice(0, 1)}
                </span>
              </>
            ) : (
              <>
                <span className="text-sm text-text-sub">{label}</span>
                <Link
                  to="/login"
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-text-sub hover:bg-panel-2 hover:text-text-main"
                >
                  登录
                </Link>
              </>
            )}
          </div>
        </header>

        {/* 页面入场动效（第八阶段）：按 pathname 换 key，spring(120,20) 只动 transform/opacity；
            MotionConfig reducedMotion="user" 遵循系统「减少动效」偏好 */}
        <MotionConfig reducedMotion="user">
          <motion.main
            key={location.pathname}
            className="flex-1"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          >
            {children}
          </motion.main>
        </MotionConfig>
      </div>
    </div>
  );
}

/** 集中路由表（决策 1：BrowserRouter + library 模式，不用 loader/framework） */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<LobbyPage />} />
          <Route path="/blackjack" element={<BlackjackPage />} />
          <Route path="/running-fast" element={<RunningFastPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<LobbyPage />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  );
}
