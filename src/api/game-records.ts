/**
 * 数据层：历史对局记录（游标分页）。类型与后端 docs/api.md 契约对齐。
 * 注意字段命名：实体字段 camelCase（sessionId 等），分页游标 snake_case（next_cursor）——与后端实现一致。
 */
import { apiFetch } from './http';

/** 后端历史记录 DTO（GameRecordEntity 序列化形状；时间为 datetime(3) 的 ISO 字符串） */
export interface GameRecordDto {
  id: number;
  sessionId: string;
  gameType: string;
  playerId: number;
  result: string;
  startedAt: string;
  endedAt: string;
  createdAt: string;
}

export interface GameRecordsPageDto {
  items: GameRecordDto[];
  /** 下一页游标（上一页最后一条 id）；null 表示没有更多 */
  next_cursor: number | null;
}

/** 历史页游戏筛选口径（契约 game_type 过滤值的白名单 + 全部） */
export type HistoryGameFilter = 'all' | 'blackjack' | 'running-fast';

/** 筛选值 → game_type 查询参数（all 不带参数） */
export function toGameTypeParam(filter: HistoryGameFilter): string | undefined {
  return filter === 'all' ? undefined : filter;
}

/** 结果徽标口径：脏 result（契约外字面量）归一为 unknown，UI 展示灰色徽标 */
export type RecordResultKind = 'win' | 'lose' | 'draw' | 'unknown';

const RESULT_LABEL: Record<RecordResultKind, string> = {
  win: '胜利',
  lose: '失败',
  draw: '平局',
  unknown: '未知',
};

/** game_type → 展示名（唯一出处；stats 映射层复用，新增游戏时只改这里） */
export const GAME_LABEL: Record<string, string> = {
  blackjack: '21 点',
  'running-fast': '跑得快',
};

export function gameLabel(gameType: string): string {
  return GAME_LABEL[gameType] ?? gameType;
}

/** datetime(3) ISO 字符串 → 「YYYY-MM-DD HH:mm」本地展示文本 */
export function formatRecordTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** 对局时长（秒，向下取整）；时间非法时返回 null */
export function formatDuration(
  startedAt: string,
  endedAt: string,
): string | null {
  const start = new Date(startedAt).getTime();
  const end = new Date(endedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return `${Math.floor((end - start) / 1000)} 秒`;
}

/** UI 消费的历史记录视图模型 */
export interface GameRecordView {
  id: number;
  gameType: string;
  gameLabel: string;
  resultKind: RecordResultKind;
  resultLabel: string;
  startedAtText: string;
  durationText: string | null;
}

export function toGameRecordView(dto: GameRecordDto): GameRecordView {
  const kind: RecordResultKind =
    dto.result === 'win' || dto.result === 'lose' || dto.result === 'draw'
      ? dto.result
      : 'unknown';
  return {
    id: dto.id,
    gameType: dto.gameType,
    gameLabel: gameLabel(dto.gameType),
    resultKind: kind,
    resultLabel: RESULT_LABEL[kind],
    startedAtText: formatRecordTime(dto.startedAt),
    durationText: formatDuration(dto.startedAt, dto.endedAt),
  };
}

/** 历史记录查询参数 */
export interface GameRecordsQuery {
  gameType?: string;
  beforeId?: number;
  limit?: number;
}

/** 游标分页查询（signal 用于筛选切换 / 卸载时中止旧请求） */
export function listGameRecords(
  query: GameRecordsQuery = {},
  opts: { signal?: AbortSignal } = {},
): Promise<GameRecordsPageDto> {
  const params = new URLSearchParams();
  if (query.gameType) params.set('game_type', query.gameType);
  if (query.beforeId !== undefined)
    params.set('before_id', String(query.beforeId));
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  const qs = params.toString();
  return apiFetch<GameRecordsPageDto>(`/game-records${qs ? `?${qs}` : ''}`, {
    signal: opts.signal,
  });
}
