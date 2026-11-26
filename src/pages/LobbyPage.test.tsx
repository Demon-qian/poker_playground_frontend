import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '@/app/AuthProvider';
import { LobbyPage } from './LobbyPage';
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

vi.mock('@/api/health', () => ({
  getHealth: vi.fn(),
}));

import { bootstrapAuth } from '@/api/auth';
import { getHealth } from '@/api/health';

/** 关键流程组件测试 1：游客首访 → 自动注册 → 大厅展示游客身份与健康状态 */
describe('LobbyPage（游客首访注册链路的 UI 分支）', () => {
  beforeEach(() => {
    vi.mocked(bootstrapAuth).mockResolvedValue(guestSession);
    vi.mocked(getHealth).mockResolvedValue({ status: 'ok' });
  });

  it('首访自动获得游客身份并在大厅展示', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<LobbyPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    // booting 提示先出现
    expect(screen.getByTestId('auth-status').textContent).toContain('游客身份');
    await waitFor(() => {
      expect(screen.getByTestId('auth-status').textContent).toContain('你好，游客');
    });
    await waitFor(() => {
      expect(screen.getByTestId('health-status').textContent).toContain('已连接');
    });
    expect(screen.getByTestId('game-cards').textContent).toContain('21 点');
    expect(bootstrapAuth).toHaveBeenCalledTimes(1);
  });
});
