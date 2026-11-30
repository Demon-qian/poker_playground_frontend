import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/app/useAuth';

type Mode = 'login' | 'register';

/** 登录注册页（第六阶段品牌化）：左侧品牌主视觉（≥1024）+ 右侧表单卡片。
 *  登录 / 注册 / 游客身份逻辑原样保留，装饰不参与表单交互。 */
export function LoginPage() {
  const { status, player, isGuest, login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const action =
      mode === 'login' ? login(username, password) : register(username, password, nickname);
    action
      .then(() => navigate('/'))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : '操作失败，请重试');
      })
      .finally(() => setSubmitting(false));
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:px-8 md:py-12 lg:flex-row lg:items-stretch lg:gap-8">
      {/* 品牌主视觉（≥1024 显示）：纯 CSS 渐变 + 网格，不参与表单交互 */}
      <section
        aria-hidden="true"
        className="arena-grid-bg relative hidden flex-1 overflow-hidden rounded-card border border-white/5 bg-gradient-to-br from-panel via-arena-bg to-panel lg:flex lg:flex-col lg:justify-between"
      >
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-tech-purple/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-tech-cyan/10 blur-3xl" />
        <div className="relative flex flex-col gap-2 p-8">
          <p className="font-display text-xs tracking-[0.3em] text-tech-cyan">
            CYBERPUNK CARD ARENA
          </p>
          <p className="font-display text-2xl font-bold tracking-wide text-text-main">
            POKER PLAYGROUND
          </p>
        </div>
        <div className="relative flex flex-col gap-1 p-8">
          <p className="text-sm text-text-sub">未来科技棋牌竞技平台</p>
          <p className="font-display text-sm tracking-wide text-tech-cyan/80">
            DEAL. PLAY. WIN.
          </p>
        </div>
      </section>

      {/* 表单卡片：逻辑原样 */}
      <section className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-card border border-white/5 bg-panel p-6 md:p-8 lg:mx-0">
        <div className="flex items-baseline justify-between">
          <h1 className="text-2xl font-bold">{mode === 'login' ? '登录' : '注册'}</h1>
          <span className="font-display text-xs tracking-[0.25em] text-tech-cyan">
            {mode === 'login' ? 'SIGN IN' : 'SIGN UP'}
          </span>
        </div>

        {isGuest && player && (
          <p className="rounded-lg border border-tech-cyan/25 bg-panel-2 px-4 py-2 text-sm text-text-sub">
            当前为游客身份（{player.nickname}）。绑定正式账号后，游客战绩不会合并到新账号（首期约定）。
          </p>
        )}
        {status === 'needs-login' && (
          <p className="rounded-lg border border-status-warning/40 bg-status-warning/10 px-4 py-2 text-sm text-status-warning">
            会话已失效，请重新登录或注册。
          </p>
        )}

        {error && (
          <p
            className="rounded-lg border border-status-danger/40 bg-status-danger/10 px-4 py-2 text-sm text-status-danger"
            role="alert"
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-text-sub">用户名</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
              className="rounded-lg border border-white/10 bg-panel-2 px-3 py-2 text-text-main outline-none transition-colors focus:border-tech-cyan/60"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-text-sub">密码</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="rounded-lg border border-white/10 bg-panel-2 px-3 py-2 text-text-main outline-none transition-colors focus:border-tech-cyan/60"
            />
          </label>
          {mode === 'register' && (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-text-sub">昵称</span>
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                required
                className="rounded-lg border border-white/10 bg-panel-2 px-3 py-2 text-text-main outline-none transition-colors focus:border-tech-cyan/60"
              />
            </label>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-tech-cyan/90 px-4 py-2 font-semibold text-arena-bg transition-colors hover:bg-tech-cyan disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? '提交中…' : mode === 'login' ? '登录' : '注册'}
          </button>
        </form>

        <button
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError(null);
          }}
          className="text-sm text-tech-cyan underline hover:text-text-main"
        >
          {mode === 'login' ? '没有账号？去注册' : '已有账号？去登录'}
        </button>
        <Link to="/" className="text-sm text-text-sub underline hover:text-text-main">
          返回大厅（继续以游客身份游玩）
        </Link>
      </section>
    </div>
  );
}
