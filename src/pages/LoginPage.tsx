import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/app/useAuth';
import { clearSession, deleteAccount, invalidateAuthSession } from '@/api/auth';

type Mode = 'login' | 'register';

/** 登录注册页（第六阶段品牌化）：左侧品牌主视觉（≥1024）+ 右侧表单卡片。
 *  登录 / 注册 / 游客身份逻辑原样保留，装饰不参与表单交互。
 *  注销入口（二期 P1，D2 决策：本期加）：仅游客态显示，内联二次确认，
 *  注销后清本地凭据并走游客首访流程重新注册。 */
export function LoginPage() {
  const { status, player, isGuest, login, register, retryBoot } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** 注销二次确认（内联，不用原生 confirm） */
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const action =
      mode === 'login'
        ? login(username, password)
        : register(username, password, nickname);
    action
      .then(() => navigate('/'))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : '操作失败，请重试');
      })
      .finally(() => setSubmitting(false));
  };

  const handleDelete = () => {
    setError(null);
    setDeleting(true);
    deleteAccount()
      .then(() => {
        // 清本地凭据 + 使 bootstrap 缓存/内存 token 失效（2026-11-30 整改）→
        // 走游客首访流程自动注册新游客（软重置，不整页刷新）
        clearSession();
        invalidateAuthSession();
        retryBoot();
        setConfirmingDelete(false);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : '注销失败，请稍后重试');
      })
      .finally(() => setDeleting(false));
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
      <section className="mx-auto flex w-full max-w-md flex-col gap-5 glow-panel rounded-card p-6 md:p-8 lg:mx-0">
        <div className="flex items-baseline justify-between">
          <h1 className="text-2xl font-bold">
            {mode === 'login' ? '登录' : '注册'}
          </h1>
          <span className="font-display text-xs tracking-[0.25em] text-tech-cyan">
            {mode === 'login' ? 'SIGN IN' : 'SIGN UP'}
          </span>
        </div>

        {isGuest && player && (
          <div
            className="flex flex-col gap-2 rounded-lg border border-tech-cyan/25 bg-panel-2 px-4 py-2 text-sm text-text-sub"
            data-testid="guest-hint"
          >
            <span>
              当前为游客身份（{player.nickname}
              ）。绑定正式账号后，游客战绩不会合并到新账号（首期约定）。
            </span>
            {/* 注销入口（二期 P1，D2 决策）：匿名化本人账号，对局/战绩保留归「已注销用户」 */}
            {confirmingDelete ? (
              <div className="flex flex-col gap-2 rounded-lg border border-status-danger/40 bg-status-danger/10 px-3 py-2">
                <span className="text-status-danger">
                  确认注销账号 {player.username}
                  ？该操作不可恢复：昵称将变为「已注销用户」，
                  历史战绩保留但不再关联任何可登录账号。
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="rounded-lg border border-status-danger/50 bg-status-danger/15 px-3 py-1 text-xs font-semibold text-status-danger transition-colors hover:bg-status-danger/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleting ? '注销中…' : '确认注销'}
                  </button>
                  <button
                    onClick={() => setConfirmingDelete(false)}
                    disabled={deleting}
                    className="rounded-lg border border-white/10 px-3 py-1 text-xs text-text-sub transition-colors hover:bg-panel-2 disabled:opacity-50"
                  >
                    取消
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setConfirmingDelete(true)}
                className="self-start text-xs text-text-sub/70 underline hover:text-status-danger"
                data-testid="delete-account-entry"
              >
                注销此游客账号
              </button>
            )}
          </div>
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
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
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
          <span className="cta-wrap inline-flex">
            <button
              type="submit"
              disabled={submitting}
              className="cta-chamfer bg-tech-cyan/90 px-4 py-2 font-semibold text-arena-bg transition-colors hover:bg-tech-cyan disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? '提交中…' : mode === 'login' ? '登录' : '注册'}
            </button>
          </span>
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
        <Link
          to="/"
          className="text-sm text-text-sub underline hover:text-text-main"
        >
          返回大厅（继续以游客身份游玩）
        </Link>
      </section>
    </div>
  );
}
