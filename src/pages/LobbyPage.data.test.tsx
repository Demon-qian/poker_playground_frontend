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
import { listGameRecords } from '@/api/game-records';
import type { GameRecordsPageDto } from '@/api/game-records';
import { listPlayerStats } from '@/api/stats';
import type { PlayerStatsDto } from '@/api/stats';
import { LobbyPage } from './LobbyPage';

/**
 * 大厅数据区块三态与身份切换测试（2026-11-30 整改，独立文件避免与
 * LobbyPage.test.tsx 的 AuthProvider 链路 mock 冲突）：
 * ① 身份切换（player.id 变化）→ 数据重拉且不展示旧数据
 * ② pending → 「加载中…」且不出现「暂无…」
 * ③ 失败 → 「加载失败」+ 重试，不静默吞成空态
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
import type { AuthContextValue } from '@/app/useAuth';

const recordDto = (id: number, result = 'win') => ({
  id,
  sessionId: `session-${id}`,
  gameType: 'blackjack',
  playerId: 1,
  result,
  startedAt: '2026-11-30T08:00:00.000Z',
  endedAt: '2026-11-30T08:01:00.000Z',
  createdAt: '2026-11-30T08:01:00.000Z',
});

const statsDto: PlayerStatsDto = {
  game_type: 'blackjack',
  total_games: 10,
  win_count: 5,
  lose_count: 5,
  draw_count: 0,
  win_rate: 0.5,
};

function authOf(id: number): AuthContextValue {
  return {
    status: 'authenticated',
    player: { id, username: `guest_${id}`, nickname: `玩家${id}` },
    isGuest: true,
    login: vi.fn(),
    register: vi.fn(),
    retryBoot: vi.fn(),
  };
}

function renderLobby(id: number) {
  vi.mocked(useAuth).mockReturnValue(authOf(id));
  return render(
    <MemoryRouter>
      <LobbyPage />
    </MemoryRouter>,
  );
}

describe('LobbyPage（数据区块三态与身份切换）', () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.mocked(listGameRecords).mockReset();
    vi.mocked(listPlayerStats).mockReset();
  });

  it('身份切换（player.id 1→2）：记录与统计重新拉取，旧数据不残留', async () => {
    vi.mocked(listGameRecords)
      .mockResolvedValueOnce({ items: [recordDto(101)], next_cursor: null })
      .mockResolvedValueOnce({
        items: [recordDto(202, 'lose')],
        next_cursor: null,
      });
    vi.mocked(listPlayerStats).mockResolvedValue([statsDto]);
    const { rerender } = renderLobby(1);
    // 玩家 1 的旧数据落地
    await waitFor(() => {
      expect(screen.getByText('胜利')).toBeTruthy();
    });
    expect(listGameRecords).toHaveBeenCalledTimes(1);
    expect(listPlayerStats).toHaveBeenCalledTimes(1);
    // 切换身份（useAuth 返回新 player.id）→ LobbyPage 内部 effect 依赖 playerId 重跑
    vi.mocked(useAuth).mockReturnValue(authOf(2));
    rerender(
      <MemoryRouter>
        <LobbyPage />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(listGameRecords).toHaveBeenCalledTimes(2);
      expect(listPlayerStats).toHaveBeenCalledTimes(2);
    });
    // 新身份数据展示，旧记录（id=101 → 胜利）不残留
    await waitFor(() => {
      expect(screen.getByText('失败')).toBeTruthy();
    });
    expect(screen.queryByText('胜利')).toBeNull();
  });

  it('pending：展示「加载中…」，不出现「暂无…」空态（2026-11-30 整改）', async () => {
    vi.mocked(listGameRecords).mockImplementation(
      () => new Promise<GameRecordsPageDto>(() => {}),
    );
    vi.mocked(listPlayerStats).mockResolvedValue([statsDto]);
    renderLobby(1);
    await waitFor(() => {
      expect(screen.getByText('记录加载中…')).toBeTruthy();
    });
    expect(
      screen.queryByText('暂无对局记录，选一款游戏开始你的第一局吧'),
    ).toBeNull();
    expect(screen.queryByText('暂无对局数据')).toBeNull();
  });

  it('失败：展示「加载失败」+ 重试按钮（不静默吞成空态），重试成功恢复列表', async () => {
    vi.mocked(listGameRecords)
      .mockRejectedValueOnce(
        new ApiError('网络异常，请检查后端服务是否可用', 0),
      )
      .mockResolvedValueOnce({
        items: [recordDto(1), recordDto(2, 'lose')],
        next_cursor: null,
      });
    vi.mocked(listPlayerStats).mockResolvedValue([statsDto]);
    renderLobby(1);
    const alert = await screen.findByText('加载失败');
    expect(alert).toBeTruthy();
    expect(
      screen.queryByText('暂无对局记录，选一款游戏开始你的第一局吧'),
    ).toBeNull();
    // 重试成功 → 错误消失、记录恢复（失败/胜利徽标；快速开始卡片为 Link 不受数据影响）
    fireEvent.click(screen.getByRole('button', { name: '重试' }));
    await waitFor(() => {
      expect(screen.queryByText('加载失败')).toBeNull();
    });
    expect(screen.getByText('失败')).toBeTruthy();
    expect(screen.getByText('胜利')).toBeTruthy();
    expect(listGameRecords).toHaveBeenCalledTimes(2);
  });
});
