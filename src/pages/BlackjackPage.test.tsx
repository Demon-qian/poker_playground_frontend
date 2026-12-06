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
import { playBlackjackAction, startBlackjackSession } from '@/api/blackjack';
import type { BlackjackStateView } from '@/api/blackjack';
import { BlackjackPage } from './BlackjackPage';

/**
 * 21 点关键流程组件测试（2026-11-29 整改新增，覆盖评审缺口）：
 * ① 玩家回合暗牌语义 ② 终局翻牌与结算横幅 ③ busy 禁用 ④ 404 恢复链路。
 * 映射函数 toBlackjackView 不 mock（importOriginal 合并真实实现），
 * 验证「hook 忘记调用映射」这类回归能在组件层暴露；api 网络函数仍 mock。
 */
vi.mock('@/api/blackjack', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/blackjack')>();
  return {
    ...actual,
    startBlackjackSession: vi.fn(),
    playBlackjackAction: vi.fn(),
  };
});

vi.mock('@/app/useAuth', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '@/app/useAuth';

const playingState = (sessionId: string): BlackjackStateView => ({
  sessionId,
  status: 'player_turn',
  playerHand: [
    { rank: 'A', suit: 'S' },
    { rank: 'K', suit: 'H' },
  ],
  playerScore: 21,
  dealerHand: [{ rank: '9', suit: 'D' }],
  dealerScore: null,
  result: null,
});

const finishedState = (sessionId: string): BlackjackStateView => ({
  sessionId,
  status: 'finished',
  playerHand: [
    { rank: 'A', suit: 'S' },
    { rank: 'K', suit: 'H' },
  ],
  playerScore: 21,
  dealerHand: [
    { rank: '9', suit: 'D' },
    { rank: 'Q', suit: 'C' },
  ],
  dealerScore: 19,
  result: 'win',
});

/** 手动控制 resolve 的延迟 promise，用于模拟请求进行中 */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <BlackjackPage />
    </MemoryRouter>,
  );
}

/** 开局并等到玩家回合（要牌/停牌按钮出现） */
async function startToPlaying() {
  fireEvent.click(screen.getByRole('button', { name: '开始对局' }));
  await screen.findByRole('button', { name: '停牌' });
}

describe('BlackjackPage（21 点关键流程组件测试）', () => {
  // vitest 未开 globals，RTL 自动 cleanup 不生效，需手动注册
  afterEach(cleanup);

  beforeEach(() => {
    vi.mocked(startBlackjackSession).mockReset();
    vi.mocked(playBlackjackAction).mockReset();
    vi.mocked(useAuth).mockReturnValue({
      status: 'authenticated',
      player: { id: 1, username: 'guest_test', nickname: '玩家' },
      isGuest: true,
      login: vi.fn(),
      register: vi.fn(),
      retryBoot: vi.fn(),
    });
  });

  it('玩家回合：庄家 1 张明牌 + 1 张暗牌（牌背），庄家点数展示占位「？」', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    renderPage();
    await startToPlaying();
    // 明牌与暗牌语义（走真实 toBlackjackView：玩家回合 dealerHiddenCount = 1）
    expect(screen.getByRole('img', { name: '方块9' })).toBeTruthy();
    expect(screen.getAllByRole('img', { name: '暗牌' })).toHaveLength(1);
    // 点数徽标：庄家未知「？」，玩家已知「21 点」
    const badges = screen.getAllByTestId('score-badge');
    expect(badges).toHaveLength(2);
    expect(badges[0].textContent).toBe('？');
    expect(badges[1].textContent).toBe('21 点');
  });

  it('stand 终局：庄家暗牌全部翻明，结算横幅展示结果，「再来一局」回到 idle', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    vi.mocked(playBlackjackAction).mockResolvedValue(finishedState('s-1'));
    renderPage();
    await startToPlaying();
    fireEvent.click(screen.getByRole('button', { name: '停牌' }));
    // 结算横幅出现（role="status" 只包文案）
    const banner = await screen.findByTestId('blackjack-result');
    expect(banner.textContent).toContain('你赢了');
    // 终局翻明：无暗牌，庄家两张牌可见
    expect(screen.queryByRole('img', { name: '暗牌' })).toBeNull();
    expect(screen.getByRole('img', { name: '方块9' })).toBeTruthy();
    expect(screen.getByRole('img', { name: '梅花Q' })).toBeTruthy();
    // 再来一局（2026-11-30 与跑得快统一）：reset + start 直接开新局（按钮文案/testid 不变）
    fireEvent.click(screen.getByRole('button', { name: '再来一局' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '要牌' })).toBeTruthy();
    });
    expect(screen.queryByTestId('blackjack-result')).toBeNull();
  });

  it('busy 时要牌/停牌禁用（防连点），请求结束后恢复', async () => {
    vi.mocked(startBlackjackSession).mockResolvedValue(playingState('s-1'));
    const d = deferred<BlackjackStateView>();
    renderPage();
    await startToPlaying();
    vi.mocked(playBlackjackAction).mockReturnValue(d.promise);
    fireEvent.click(screen.getByRole('button', { name: '停牌' }));
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: '要牌' }).disabled,
    ).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: '停牌' }).disabled,
    ).toBe(true);
    d.resolve(finishedState('s-1'));
    await waitFor(() => {
      expect(screen.getByTestId('blackjack-result')).toBeTruthy();
    });
  });

  it('act 收到 404：旧牌桌与操作按钮消失，错误条引导「重新开局」并进入新对局', async () => {
    vi.mocked(startBlackjackSession)
      .mockResolvedValueOnce(playingState('s-1'))
      .mockResolvedValueOnce(playingState('s-2'));
    vi.mocked(playBlackjackAction).mockRejectedValue(
      new ApiError('对局不存在', 404),
    );
    renderPage();
    await startToPlaying();
    fireEvent.click(screen.getByRole('button', { name: '要牌' }));
    // 错误条出现，旧牌桌（含操作按钮与牌面）被清空
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('对局不存在');
    expect(screen.queryByRole('button', { name: '要牌' })).toBeNull();
    expect(screen.queryByRole('img', { name: '方块9' })).toBeNull();
    // 重新开局：拿到新 sessionId（s-2），恢复可操作
    fireEvent.click(screen.getByRole('button', { name: '重新开局' }));
    await screen.findByRole('button', { name: '停牌' });
    expect(startBlackjackSession).toHaveBeenCalledTimes(2);
    expect(playBlackjackAction).toHaveBeenCalledTimes(1); // 失效 session 未被重复请求
    expect(screen.getAllByRole('img', { name: '暗牌' })).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
