/**
 * 数据层：玩家各游戏统计。类型与后端 docs/api.md 契约对齐（snake_case）。
 */
import { apiFetch } from './http';
import { gameLabel } from './game-records';

export interface PlayerStatsDto {
  game_type: string;
  total_games: number;
  win_count: number;
  lose_count: number;
  draw_count: number;
  /** 4 位小数（0~1），0 局为 0 */
  win_rate: number;
}

/** UI 消费的统计视图模型 */
export interface PlayerStatsView {
  gameType: string;
  gameLabel: string;
  totalGames: number;
  winCount: number;
  loseCount: number;
  drawCount: number;
  /** 百分比文本（如「33.3%」），0 局为「—」 */
  winRateText: string;
  /** 进度条等数值场景使用（0~100，1 位小数）；0 局为 null（2026-11-30 整改：不再 parseFloat 文本） */
  winRatePercent: number | null;
}

export function toPlayerStatsView(dto: PlayerStatsDto): PlayerStatsView {
  return {
    gameType: dto.game_type,
    // game_type 展示名与历史记录映射同一出处（game-records.GAME_LABEL）
    gameLabel: gameLabel(dto.game_type),
    totalGames: dto.total_games,
    winCount: dto.win_count,
    loseCount: dto.lose_count,
    drawCount: dto.draw_count,
    winRateText:
      dto.total_games === 0 ? '—' : `${(dto.win_rate * 100).toFixed(1)}%`,
    winRatePercent:
      dto.total_games === 0 ? null : Number((dto.win_rate * 100).toFixed(1)),
  };
}

/**
 * 统计查询（可选 game_type 过滤；signal 用于卸载中止）。
 * 契约形状（2026-11-29 整改归一）：不带 game_type 返回数组；带 game_type 后端返回单对象
 * （该游戏无统计时 404）。本函数统一归一为**数组**返回，调用方无需感知两种形状。
 */
export async function listPlayerStats(
  query: { gameType?: string } = {},
  opts: { signal?: AbortSignal } = {},
): Promise<PlayerStatsDto[]> {
  if (!query.gameType) {
    return apiFetch<PlayerStatsDto[]>('/stats', { signal: opts.signal });
  }
  const single = await apiFetch<PlayerStatsDto>(
    `/stats?game_type=${encodeURIComponent(query.gameType)}`,
    { signal: opts.signal },
  );
  return [single];
}
