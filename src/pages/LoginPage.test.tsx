import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  deleteAccount: vi.fn(async () => ({ deleted: true })),
  // 缓存失效函数也要 mock（LoginPage.handleDelete 调用；真实清缓存逻辑由 api/auth.test stub 用例覆盖）
  invalidateAuthSession: vi.fn(),
}));

import {
  bootstrapAuth,
  clearSession,
  deleteAccount,
  loginWithCredentials,
} from '@/api/auth';

function renderLoginPage() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>
    </AuthProvider>,
  );
}

/** 关键流程组件测试 2：登录失败 → 错误信息展示（不跳转） */
describe('LoginPage（登录表单 UI 分支）', () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.mocked(bootstrapAuth).mockResolvedValue(guestSession);
    vi.mocked(loginWithCredentials).mockRejectedValue(
      new ApiError('用户名或密码错误', 401),
    );
  });

  it('登录失败时展示后端错误信息', async () => {
    renderLoginPage();
    // 等游客身份就绪（LoginPage 依赖 useAuth）
    await screen.findByText(/游客身份/);

    fireEvent.change(screen.getByLabelText('用户名'), {
      target: { value: 'alice' },
    });
    fireEvent.change(screen.getByLabelText('密码'), {
      target: { value: 'wrong' },
    });
    fireEvent.click(screen.getByRole('button', { name: '登录' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('用户名或密码错误');
    expect(loginWithCredentials).toHaveBeenCalledWith('alice', 'wrong');
  });

  it('品牌化布局：左侧品牌主视觉与标语渲染（第六阶段第三轮）', async () => {
    renderLoginPage();
    await screen.findByText(/游客身份/);
    expect(screen.getByText('POKER PLAYGROUND')).toBeTruthy();
    expect(screen.getByText('CYBERPUNK CARD ARENA')).toBeTruthy();
    expect(screen.getByText('DEAL. PLAY. WIN.')).toBeTruthy();
  });
});

/** 注销入口（二期 P1，D2 决策：本期加）：游客态入口 → 内联二次确认 → 注销回调链 */
describe('LoginPage（注销入口，二期 P1）', () => {
  afterEach(cleanup);

  beforeEach(() => {
    // 第一次 bootstrap：旧游客（id 1）；注销后 retryBoot 的第二次 bootstrap：新游客（id 9，
    // 用户名 guest_ 前缀）——修正「调两次即认为重注册」的弱断言（2026-11-30 收尾整改）
    vi.mocked(bootstrapAuth)
      .mockResolvedValueOnce(guestSession)
      .mockResolvedValueOnce({
        ...guestSession,
        accessToken: 'guest-token-2',
        player: { id: 9, username: 'guest_new1', nickname: '游客2' },
      });
  });

  it('游客态：显示注销入口，二次确认后调用注销并清凭据走游客重注册', async () => {
    renderLoginPage();
    await screen.findByText(/游客身份/);
    expect(bootstrapAuth).toHaveBeenCalledTimes(1);

    // 入口存在（testid 固定供回归）
    fireEvent.click(screen.getByTestId('delete-account-entry'));
    // 内联二次确认（含不可恢复警示）
    expect(screen.getByText(/确认注销账号 guest_abcd/)).toBeTruthy();
    expect(screen.queryByText('注销此游客账号')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '确认注销' }));
    await waitFor(() => {
      expect(deleteAccount).toHaveBeenCalledTimes(1);
      expect(clearSession).toHaveBeenCalledTimes(1);
    });
    // retryBoot → 重新 bootstrap（booting 窗口极短不断言瞬态文案）→ 新游客会话落地
    // （强断言：guest-hint 展示**新**玩家昵称「游客2」，而非旧会话残留「游客」）
    await waitFor(() => {
      expect(bootstrapAuth).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('guest-hint').textContent).toContain('游客2');
    });
    // 确认区收起
    expect(screen.queryByText(/确认注销账号/)).toBeNull();
  });

  it('正式账号登录态：不渲染游客注销入口', async () => {
    // 清掉 describe 级 Once 队列（避免拿到旧游客会话），单独注入正式账号会话
    vi.mocked(bootstrapAuth).mockReset();
    vi.mocked(bootstrapAuth).mockResolvedValue({
      ...guestSession,
      isGuest: false,
      username: 'alice',
      player: { id: 2, username: 'alice', nickname: '爱丽丝' },
    });
    renderLoginPage();
    await screen.findByRole('button', { name: '登录' });
    expect(screen.queryByTestId('delete-account-entry')).toBeNull();
  });
});
