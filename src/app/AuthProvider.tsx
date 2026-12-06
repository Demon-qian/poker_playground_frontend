import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  bootstrapAuth,
  clearSession,
  loginWithCredentials,
  registerWithCredentials,
} from '@/api/auth';
import { onAuthExpired, setAccessToken } from '@/api/http';
import type { AuthPlayer } from '@/api/auth';
import { AuthContext } from './useAuth';
import type { AuthStatus } from './useAuth';

/**
 * 登录态管理（决策 2）：
 * - 启动：有未过期 token 直接用 → 过期静默重登 → 无凭据自动注册新游客
 * - 401 恢复由 api 层收口；恢复耗尽通过 auth:expired 事件到这里转 needs-login，
 *   本组件与游戏 hook 都不自行触发重登（防双触发）
 * - token 注入经 setAccessToken（api 层唯一入口）
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('booting');
  const [player, setPlayer] = useState<AuthPlayer | null>(null);
  const [bootTick, setBootTick] = useState(0);

  useEffect(() => {
    // disposed 用对象包装：裸 let 会被 TS 按 IIFE 调用时刻窄化为 false，误判闭包内判空恒假
    const state = { disposed: false };
    const off = onAuthExpired(() => {
      // 401 链路耗尽：会话失效（正式账号凭据失效 / 游客重注册也失败）
      setAccessToken(null);
      clearSession();
      setPlayer(null);
      setStatus('needs-login');
    });
    void (async () => {
      try {
        const session = await bootstrapAuth();
        if (state.disposed) return;
        setPlayer(session.player);
        setStatus(session.isGuest ? 'guest' : 'authenticated');
      } catch {
        if (state.disposed) return;
        setStatus('error');
      }
    })();
    return () => {
      state.disposed = true;
      off();
    };
  }, [bootTick]);

  const login = useCallback(async (username: string, password: string) => {
    const session = await loginWithCredentials(username, password);
    setPlayer(session.player);
    setStatus('authenticated');
  }, []);

  const register = useCallback(
    async (username: string, password: string, nickname: string) => {
      const session = await registerWithCredentials(
        username,
        password,
        nickname,
      );
      setPlayer(session.player);
      setStatus('authenticated');
    },
    [],
  );

  const retryBoot = useCallback(() => {
    setStatus('booting');
    setBootTick((t) => t + 1);
  }, []);

  const value = useMemo(
    () => ({
      status,
      player,
      isGuest: status === 'guest',
      login,
      register,
      retryBoot,
    }),
    [status, player, login, register, retryBoot],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
