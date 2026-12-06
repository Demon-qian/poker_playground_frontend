import { createContext, useContext } from 'react';
import type { AuthPlayer } from '@/api/auth';

/** booting：游客自动注册/静默重登进行中；needs-login：401 链路耗尽，引导登录 */
export type AuthStatus =
  'booting' | 'guest' | 'authenticated' | 'needs-login' | 'error';

export interface AuthContextValue {
  status: AuthStatus;
  player: AuthPlayer | null;
  isGuest: boolean;
  /** 手动登录（绑定正式账号，覆盖游客会话；游客战绩不合并，首期接受） */
  login: (username: string, password: string) => Promise<void>;
  register: (
    username: string,
    password: string,
    nickname: string,
  ) => Promise<void>;
  /** 启动失败（如后端不可用）重试 */
  retryBoot: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用');
  return ctx;
}
