import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import { AuthProvider } from '@/app/AuthProvider';
import { LoginPage } from './LoginPage';
import type { AuthSession } from '@/api/auth';

const guestSession: AuthSession = {
  username: 'guest_abcd',
  password: 'pw',
  isGuest: true,
  accessToken: 'guest-token',
  player: { id: 1, username: 'guest_abcd', nickname: '游客' },
};

vi.mock('@/api/auth', () => ({
  bootstrapAuth: vi.fn(),
  clearSession: vi.fn(),
  loginWithCredentials: vi.fn(),
  registerWithCredentials: vi.fn(),
  onAuthExpired: vi.fn(() => () => {}),
  setAccessToken: vi.fn(),
}));

import { bootstrapAuth, loginWithCredentials } from '@/api/auth';

/** 关键流程组件测试 2：登录失败 → 错误信息展示（不跳转） */
describe('LoginPage（登录表单 UI 分支）', () => {
  beforeEach(() => {
    vi.mocked(bootstrapAuth).mockResolvedValue(guestSession);
    vi.mocked(loginWithCredentials).mockRejectedValue(new ApiError('用户名或密码错误', 401));
  });

  it('登录失败时展示后端错误信息', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>,
    );
    // 等游客身份就绪（LoginPage 依赖 useAuth）
    await screen.findByText(/游客身份/);

    fireEvent.change(screen.getByLabelText('用户名'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: '登录' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('用户名或密码错误');
    expect(loginWithCredentials).toHaveBeenCalledWith('alice', 'wrong');
  });
});
