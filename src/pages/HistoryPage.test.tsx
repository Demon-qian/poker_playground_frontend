import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/http';
import { listGameRecords } from '@/api/game-records';
import type { GameRecordsPageDto } from '@/api/game-records';
import { listPlayerStats } from '@/api/stats';
import type { PlayerStatsDto } from '@/api/stats';
import { HistoryPage } from './HistoryPage';

/**
 * 历史与统计页关键流程组件测试（2026-11-29 第五阶段整改）：
 * ① 统计加载成功渲染 ② 统计失败重试 ③ 身份切换统计重新拉取 ④ 加载更多失败重试保留列表。
 * 映射函数不 mock（importOriginal 合并真实实现），api 网络函数 mock。
 */
vi.mock('@/api/game-records', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/game-records')>();
  return {
    ...actual,
    listGameRecords: vi.fn(),
  };
});

vi.mock('@/api/stats', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/stats')>();
  return {
    ...actual,
    listPlayerStats: vi.fn(),
  };
});

vi.mock('@/app/useAuth', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '@/app/useAuth';

const statsDto: PlayerStatsDto = {
  game_type: 'blackjack',
  total_games: 24,
  win_count: 9,
  lose_count: 14,
  draw_count: 1,
  win_rate: 0.375,
};

const dto = (id: number, result = 'win') => ({
  id,
  sessionId: `session-${id}`,
  gameType: 'blackjack',
  playerId: 1,
  result,
  startedAt: '2026-11-29T08:00:00.000Z',
  endedAt: '2026-11-29T08:01:00.000Z',
  createdAt: '2026-11-29T08:01:00.000Z',
});

const page = (
  ids: number[],
  nextCursor: number | null,
): GameRecordsPageDto => ({
  items: ids.map((id) => dto(id)),
  next_cursor: nextCursor,
});

let currentPlayerId: number;

function renderPage() {
  return render(
    <MemoryRouter>
      <HistoryPage />
    </MemoryRouter>,
  );
}

describe('HistoryPage（历史与统计关键流程组件测试）', () => {
  // vitest 未开 globals，RTL 自动 cleanup 不生效，需手动注册
  afterEach(cleanup);

  beforeEach(() => {
    vi.mocked(listGameRecords).mockReset();
    vi.mocked(listPlayerStats).mockReset();
    currentPlayerId = 1;
    vi.mocked(useAuth).mockImplementation(() => ({
      status: 'authenticated',
      player: { id: currentPlayerId, username: 'guest_test', nickname: '玩家' },
      isGuest: true,
      login: vi.fn(),
      register: vi.fn(),
      retryBoot: vi.fn(),
    }));
  });

  it('统计加载成功：卡片展示总局/胜负平/胜率，历史列表正常渲染', async () => {
    vi.mocked(listPlayerStats).mockResolvedValue([statsDto]);
    vi.mocked(listGameRecords).mockResolvedValue(page([1, 2], 2));
    renderPage();
    const cards = await screen.findByTestId('stats-cards');
    expect(cards.textContent).toContain('总局 24');
    expect(cards.textContent).toContain('胜率 37.5%');
    await waitFor(() => {
      expect(screen.getAllByTestId('history-list').length).toBeGreaterThan(0);
    });
    // 徽标含符号前缀（2026-11-30 非颜色区分整改）：textContent = ✓胜利
    expect(screen.getAllByTestId(/^result-badge-/)[0].textContent).toBe(
      '✓胜利',
    );
  });

  it('统计加载失败：错误条 + 重试按钮，重试成功后卡片出现', async () => {
    vi.mocked(listPlayerStats)
      .mockRejectedValueOnce(
        new ApiError('网络异常，请检查后端服务是否可用', 0),
      )
      .mockResolvedValue([statsDto]);
    vi.mocked(listGameRecords).mockResolvedValue(page([], null));
    renderPage();
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('统计加载失败');
    fireEvent.click(screen.getByRole('button', { name: '重试' }));
    const cards = await screen.findByTestId('stats-cards');
    expect(cards.textContent).toContain('胜率 37.5%');
    expect(listPlayerStats).toHaveBeenCalledTimes(2);
  });

  it('身份切换（player.id 变化）：统计重新拉取，旧数据不再展示', async () => {
    vi.mocked(listPlayerStats).mockResolvedValue([statsDto]);
    vi.mocked(listGameRecords).mockResolvedValue(page([], null));
    const { rerender } = renderPage();
    await screen.findByTestId('stats-cards');
    expect(listPlayerStats).toHaveBeenCalledTimes(1);
    // 身份切换：AuthProvider 更新 player.id → key 变化 → StatsCards 重挂载重拉
    currentPlayerId = 2;
    rerender(
      <MemoryRouter>
        <HistoryPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(listPlayerStats).toHaveBeenCalledTimes(2);
    });
  });

  it('加载更多失败：错误条展示且已加载列表保留，重试按游标追加成功', async () => {
    vi.mocked(listPlayerStats).mockResolvedValue([]);
    vi.mocked(listGameRecords)
      .mockResolvedValueOnce(page([1, 2], 2))
      .mockRejectedValueOnce(
        new ApiError('网络异常，请检查后端服务是否可用', 0),
      )
      .mockResolvedValueOnce(page([3, 4], 4));
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByTestId(/^result-badge-/)).toHaveLength(2);
    });
    fireEvent.click(screen.getByRole('button', { name: '加载更多' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('网络异常');
    // 已加载列表保留（未被清空）
    expect(screen.getAllByTestId(/^result-badge-/)).toHaveLength(2);
    // 重试：按失败上下文重拉当前页（游标 2 追加），共 3 次请求、最终 4 条
    fireEvent.click(screen.getByRole('button', { name: '重试' }));
    await waitFor(() => {
      expect(screen.getAllByTestId(/^result-badge-/)).toHaveLength(4);
    });
    expect(listGameRecords).toHaveBeenCalledTimes(3);
    expect(listGameRecords).toHaveBeenLastCalledWith(
      { gameType: undefined, beforeId: 2, limit: 20 },
      expect.anything(),
    );
  });

  it('走势结果条：12 条记录只渲染 10 个结果块，每块有可读 aria-label（2026-11-30 收尾整改）', async () => {
    vi.mocked(listPlayerStats).mockResolvedValue([]);
    vi.mocked(listGameRecords).mockResolvedValue({
      items: Array.from({ length: 12 }, (_, i) =>
        dto(i + 1, i % 3 === 0 ? 'lose' : 'win'),
      ),
      next_cursor: null,
    });
    renderPage();
    const trend = await screen.findByTestId('history-trend');
    // 收口约束：只渲染最近 10 局
    const blocks = within(trend).getAllByRole('img');
    expect(blocks).toHaveLength(10);
    // 每块可读：aria-label = 「游戏名 结果」（不依赖颜色/符号单一通道）
    for (const block of blocks) {
      expect(block.getAttribute('aria-label')).toMatch(/^21 点 (胜利|失败)$/);
    }
    // 第 11 条不进结果条（但仍在列表中，列表徽标共 12 个）
    expect(screen.getAllByTestId(/^result-badge-/)).toHaveLength(12);
  });

  it('统计进度条 width 与 winRatePercent 一致；0 局占位为 0%（2026-11-30 收尾整改）', async () => {
    vi.mocked(listPlayerStats).mockResolvedValue([
      {
        game_type: 'blackjack',
        total_games: 24,
        win_count: 9,
        lose_count: 14,
        draw_count: 1,
        win_rate: 0.375,
      },
      {
        game_type: 'running-fast',
        total_games: 0,
        win_count: 0,
        lose_count: 0,
        draw_count: 0,
        win_rate: 0,
      },
    ]);
    vi.mocked(listGameRecords).mockResolvedValue(page([], null));
    renderPage();
    const cards = await screen.findByTestId('stats-cards');
    const bars = cards.querySelectorAll('div[style*="width"]');
    expect(bars).toHaveLength(2);
    expect(bars[0].getAttribute('style')).toContain('37.5%');
    expect(bars[1].getAttribute('style')).toContain('0%');
  });
});
