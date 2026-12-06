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
import {
  startRunningFastSession,
  submitRunningFastAction,
} from '@/api/running-fast';
import type { RunningFastStateView } from '@/api/running-fast';
import { RunningFastPage } from './RunningFastPage';

/**
 * 跑得快关键流程组件测试（2026-11-29 第四阶段整改补强）：
 * ① 自由出牌权禁用过牌 ② 400 保留选牌可继续 ③ 404 旧牌桌消失可重开
 * ④ 终局揭示与结算横幅 ⑤ 自由权时桌面标注「上轮桌面」。
 * 映射函数 toRunningFastView 不 mock（importOriginal 合并真实实现），
 * 验证 hook→UI 真实接入 kind→kindLabel 映射；api 网络函数 mock。
 */
vi.mock('@/api/running-fast', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/running-fast')>();
  return {
    ...actual,
    startRunningFastSession: vi.fn(),
    submitRunningFastAction: vi.fn(),
  };
});

vi.mock('@/app/useAuth', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '@/app/useAuth';

const playingState = (sessionId: string): RunningFastStateView => ({
  sessionId,
  status: 'player_turn',
  playerHand: [
    { rank: '3', suit: 'S' },
    { rank: '9', suit: 'D' },
    { rank: '2', suit: 'H' },
  ],
  bots: [
    { botId: 'bot-1', remaining: 15 },
    { botId: 'bot-2', remaining: 16 },
  ],
  table: null,
  freeTurn: true,
  result: null,
  revealedHands: null,
});

const pressedState = (sessionId: string): RunningFastStateView => ({
  ...playingState(sessionId),
  table: { seat: 'bot-1', cards: [{ rank: '7', suit: 'C' }], kind: 'single' },
  freeTurn: false,
});

/** 玩家出完上轮两家全过：自由权 + 桌面是玩家自己的牌（上轮桌面） */
const freeTurnAfterPlay = (sessionId: string): RunningFastStateView => ({
  ...playingState(sessionId),
  playerHand: [
    { rank: '3', suit: 'S' },
    { rank: '9', suit: 'D' },
  ],
  table: { seat: 'player', cards: [{ rank: '2', suit: 'H' }], kind: 'single' },
  freeTurn: true,
});

const finishedState = (sessionId: string): RunningFastStateView => ({
  sessionId,
  status: 'finished',
  playerHand: [],
  bots: [
    { botId: 'bot-1', remaining: 3 },
    { botId: 'bot-2', remaining: 0 },
  ],
  table: { seat: 'bot-2', cards: [{ rank: '2', suit: 'C' }], kind: 'single' },
  freeTurn: false,
  result: 'lose',
  revealedHands: {
    'bot-1': [{ rank: 'A', suit: 'S' }],
    'bot-2': [
      { rank: 'K', suit: 'D' },
      { rank: 'Q', suit: 'C' },
    ],
  },
});

function renderPage() {
  return render(
    <MemoryRouter>
      <RunningFastPage />
    </MemoryRouter>,
  );
}

async function startToPlaying() {
  fireEvent.click(screen.getByRole('button', { name: '开始对局' }));
  await screen.findByTestId('player-hand-count');
}

describe('RunningFastPage（跑得快关键流程组件测试）', () => {
  // vitest 未开 globals，RTL 自动 cleanup 不生效，需手动注册
  afterEach(cleanup);

  beforeEach(() => {
    vi.mocked(startRunningFastSession).mockReset();
    vi.mocked(submitRunningFastAction).mockReset();
    vi.mocked(useAuth).mockReturnValue({
      status: 'authenticated',
      player: { id: 1, username: 'guest_test', nickname: '玩家' },
      isGuest: true,
      login: vi.fn(),
      register: vi.fn(),
      retryBoot: vi.fn(),
    });
  });

  it('开局自由出牌权：过牌禁用 + 提示文案，未选牌时出牌也禁用', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(playingState('s-1'));
    renderPage();
    await startToPlaying();
    expect(screen.getByTestId('free-turn-hint').textContent).toContain(
      '必须出牌',
    );
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: '过牌' }).disabled,
    ).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: '出牌' }).disabled,
    ).toBe(true);
    // 手牌按钮 aria-label 带花色名（P1-5 a11y）
    expect(screen.getByRole('button', { name: '选 黑桃3' })).toBeTruthy();
  });

  it('出牌 400：错误条展示且选牌保留，可继续过牌推进（选牌在新回合清空）', async () => {
    // 被压状态开局（freeTurn=false，过牌可用）：出 3 压不起 bot 的单张 7
    vi.mocked(startRunningFastSession).mockResolvedValue(pressedState('s-1'));
    vi.mocked(submitRunningFastAction)
      .mockRejectedValueOnce(new ApiError('出牌不合法：压不起上家的牌', 400))
      // 真实后端每次返回全新 JSON 对象（引用不同），mock 也要每次新建以触发 state 更新
      .mockImplementation(() => Promise.resolve(pressedState('s-1')));
    renderPage();
    await startToPlaying();
    // 选牌 → 出牌 → 400
    fireEvent.click(screen.getByRole('button', { name: '选 黑桃3' }));
    fireEvent.click(screen.getByRole('button', { name: '出牌（1）' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('压不起上家的牌');
    // 选牌保留（aria-pressed 仍为 true，出牌按钮仍带数量）
    expect(screen.getByRole('button', { name: '取消选 黑桃3' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '出牌（1）' })).toBeTruthy();
    // 继续过牌 → 成功推进，选牌清空、错误条消失（清选牌 effect 在 state 更新渲染后触发）
    fireEvent.click(screen.getByRole('button', { name: '过牌' }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByRole('button', { name: '选 黑桃3' })).toBeTruthy();
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name: '出牌' })
          .disabled,
      ).toBe(true);
    });
  });

  it('act 404：旧牌桌消失、错误条引导「重新开局」，重开后进入新对局', async () => {
    vi.mocked(startRunningFastSession)
      .mockResolvedValueOnce(playingState('s-1'))
      .mockResolvedValueOnce(playingState('s-2'));
    vi.mocked(submitRunningFastAction).mockRejectedValue(
      new ApiError('对局不存在', 404),
    );
    renderPage();
    await startToPlaying();
    fireEvent.click(screen.getByRole('button', { name: '选 黑桃3' }));
    fireEvent.click(screen.getByRole('button', { name: '出牌（1）' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('对局不存在');
    // 旧牌桌与操作按钮消失
    expect(screen.queryByTestId('table-area')).toBeNull();
    expect(screen.queryByRole('button', { name: '过牌' })).toBeNull();
    // 重新开局：拿到新 session，恢复可操作
    fireEvent.click(screen.getByRole('button', { name: '重新开局' }));
    await screen.findByTestId('player-hand-count');
    expect(startRunningFastSession).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: '选 黑桃3' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('终局：揭示两家电脑手牌（role=group）+ 结算横幅，「再来一局」reset+start 直接开新局', async () => {
    vi.mocked(startRunningFastSession)
      .mockResolvedValueOnce(playingState('s-1'))
      .mockResolvedValueOnce(playingState('s-2'));
    vi.mocked(submitRunningFastAction).mockResolvedValue(finishedState('s-1'));
    renderPage();
    await startToPlaying();
    fireEvent.click(screen.getByRole('button', { name: '选 黑桃3' }));
    fireEvent.click(screen.getByRole('button', { name: '出牌（1）' }));
    // 结算横幅（真实映射：result 透传）
    const banner = await screen.findByTestId('running-fast-result');
    expect(banner.textContent).toContain('你输了');
    // 终局揭示：role=group + 电脑手牌牌面（真实映射 revealedHands）
    const groups = screen.getAllByRole('group', { name: /电脑 \d的手牌/ });
    expect(groups).toHaveLength(2);
    expect(screen.getByRole('img', { name: '黑桃A' })).toBeTruthy();
    expect(screen.getByRole('img', { name: '梅花Q' })).toBeTruthy();
    // 手牌为 0：终局文案而非「等待发牌…」
    expect(screen.getByTestId('hand-empty-hint').textContent).toBe(
      '手牌已出完',
    );
    // 再来一局：reset + start（第二次开局请求），回到新对局
    fireEvent.click(screen.getByRole('button', { name: '再来一局' }));
    await screen.findByTestId('player-hand-count');
    expect(startRunningFastSession).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('running-fast-result')).toBeNull();
  });

  it('自由出牌权且桌面有牌：标注「上轮桌面」，弱化展示避免误读为压制目标', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(
      freeTurnAfterPlay('s-1'),
    );
    renderPage();
    await startToPlaying();
    const table = screen.getByTestId('table-area');
    expect(table.textContent).toContain('上轮桌面');
    expect(table.textContent).toContain('可出任意合法牌型');
    // 真实映射：kindLabel 由映射层给出（single → 单张）
    expect(table.textContent).toContain('你 出的 单张');
  });

  it('桌面 seat 指向 bot-1：仅电脑 1 座位显示「最新出牌」，电脑 2 与玩家座位不显示（2026-11-30 整改）', async () => {
    vi.mocked(startRunningFastSession).mockResolvedValue(pressedState('s-1'));
    renderPage();
    await startToPlaying();
    // pressedState 的 table.seat = 'bot-1'：唯一高亮徽章落在电脑 1
    const badges = screen.getAllByText('最新出牌');
    expect(badges).toHaveLength(1);
    // 玩家座位条不显示该徽章（其状态文案为回合提示）
    expect(screen.queryByTestId('free-turn-hint')).toBeNull();
    const seats = screen.getByTestId('bot-seats');
    expect(seats.textContent).toContain('电脑 1');
    expect(seats.textContent).toContain('最新出牌');
  });
});
