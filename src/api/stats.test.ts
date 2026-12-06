import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAccessToken } from './http';
import { listPlayerStats, toPlayerStatsView } from './stats';
import type { PlayerStatsDto } from './stats';

const statsDto: PlayerStatsDto = {
  game_type: 'blackjack',
  total_games: 24,
  win_count: 9,
  lose_count: 14,
  draw_count: 1,
  win_rate: 0.375,
};

function fakeResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
});

describe('listPlayerStats（契约形状归一，2026-11-29 整改）', () => {
  it('不带 game_type：后端返回数组，原样透传', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse([statsDto]));
    vi.stubGlobal('fetch', fetchMock);
    const result = await listPlayerStats();
    expect(result).toEqual([statsDto]);
    expect(String(fetchMock.mock.calls[0][0])).not.toContain('game_type');
  });

  it('带 game_type：后端返回单对象，归一为单元素数组（调用方无需感知两种形状）', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(statsDto));
    vi.stubGlobal('fetch', fetchMock);
    const result = await listPlayerStats({ gameType: 'blackjack' });
    expect(result).toEqual([statsDto]);
    expect(String(fetchMock.mock.calls[0][0])).toContain('game_type=blackjack');
  });
});

describe('toPlayerStatsView（DTO→视图模型映射）', () => {
  it('胜率归一为百分比文本，统计字段透传', () => {
    const view = toPlayerStatsView(statsDto);
    expect(view.gameType).toBe('blackjack');
    expect(view.gameLabel).toBe('21 点');
    expect(view.winRateText).toBe('37.5%');
    expect(view.totalGames).toBe(24);
    expect(view.winCount).toBe(9);
    expect(view.loseCount).toBe(14);
    expect(view.drawCount).toBe(1);
  });

  it('0 局：胜率显示占位「—」而非 0%', () => {
    const view = toPlayerStatsView({
      ...statsDto,
      total_games: 0,
      win_rate: 0,
    });
    expect(view.winRateText).toBe('—');
  });

  it('未登记 game_type：展示名原样透传（不抛错）', () => {
    const view = toPlayerStatsView({ ...statsDto, game_type: 'future-game' });
    expect(view.gameLabel).toBe('future-game');
  });
});
