import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Shell } from './router';
import { useAuth } from './useAuth';

/** 全局壳测试（2026-11-30 整改）：登录入口可达性、导航只含真实页面 */
vi.mock('./useAuth', () => ({
  useAuth: vi.fn(),
}));

import type { AuthContextValue } from './useAuth';

const authValue = (
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue => ({
  status: 'authenticated',
  player: { id: 1, username: 'guest_test', nickname: '玩家' },
  isGuest: true,
  login: vi.fn(),
  register: vi.fn(),
  retryBoot: vi.fn(),
  ...overrides,
});

function renderShell() {
  return render(
    <MemoryRouter>
      <Shell>
        <p>content</p>
      </Shell>
    </MemoryRouter>,
  );
}

describe('Shell（全局壳）', () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.mocked(useAuth).mockReset();
  });

  it('已登录（含游客）：昵称是进入 /login 的可点击链接（绑定账号入口）', () => {
    vi.mocked(useAuth).mockReturnValue(authValue());
    renderShell();
    const link = screen.getByRole('link', { name: '玩家' });
    expect(link.getAttribute('href')).toBe('/login');
  });

  it('无 player（booting）：展示状态文案与「登录」入口', () => {
    vi.mocked(useAuth).mockReturnValue(
      authValue({ status: 'booting', player: null, isGuest: false }),
    );
    renderShell();
    expect(screen.getByText('登录中…')).toBeTruthy();
    const link = screen.getByRole('link', { name: '登录' });
    expect(link.getAttribute('href')).toBe('/login');
  });

  it('导航只收录真实页面，不渲染无后端的占位入口（排行榜 / 设置）', () => {
    vi.mocked(useAuth).mockReturnValue(authValue());
    renderShell();
    // 侧栏 + 窄屏顶条各渲染一份导航（CSS 隐藏但 DOM 存在），各 2 份
    expect(screen.getAllByRole('link', { name: '21 点' })).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: '跑得快' })).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: '历史战绩' })).toHaveLength(2);
    expect(screen.queryByRole('link', { name: '排行榜' })).toBeNull();
    expect(screen.queryByRole('link', { name: '设置' })).toBeNull();
  });
});
