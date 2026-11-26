import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/app/useAuth';

type Mode = 'login' | 'register';

/** 登录注册页：手动注册/登录（绑定正式账号入口；游客身份在首次访问时已自动创建） */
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
    <div className="mx-auto flex max-w-md flex-col gap-5 px-6 py-10">
      <h1 className="text-2xl font-bold">{mode === 'login' ? '登录' : '注册'}</h1>

      {isGuest && player && (
        <p className="rounded-lg border border-emerald-800 bg-emerald-900 px-4 py-2 text-sm text-emerald-300">
          当前为游客身份（{player.nickname}）。绑定正式账号后，游客战绩不会合并到新账号（首期约定）。
        </p>
      )}
      {status === 'needs-login' && (
        <p className="rounded-lg border border-amber-800 bg-amber-950 px-4 py-2 text-sm text-amber-300">
          会话已失效，请重新登录或注册。
        </p>
      )}

      {error && (
        <p className="rounded-lg border border-red-800 bg-red-950 px-4 py-2 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-emerald-300">用户名</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
            className="rounded-lg border border-emerald-700 bg-emerald-950 px-3 py-2 outline-none focus:border-emerald-500"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-emerald-300">密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            className="rounded-lg border border-emerald-700 bg-emerald-950 px-3 py-2 outline-none focus:border-emerald-500"
          />
        </label>
        {mode === 'register' && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-emerald-300">昵称</span>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              required
              className="rounded-lg border border-emerald-700 bg-emerald-950 px-3 py-2 outline-none focus:border-emerald-500"
            />
          </label>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold hover:bg-emerald-500 disabled:opacity-50"
        >
          {submitting ? '提交中…' : mode === 'login' ? '登录' : '注册'}
        </button>
      </form>

      <button
        onClick={() => {
          setMode(mode === 'login' ? 'register' : 'login');
          setError(null);
        }}
        className="text-sm text-emerald-400 underline hover:text-emerald-200"
      >
        {mode === 'login' ? '没有账号？去注册' : '已有账号？去登录'}
      </button>
      <Link to="/" className="text-sm text-emerald-500 underline hover:text-emerald-300">
        返回大厅（继续以游客身份游玩）
      </Link>
    </div>
  );
}
