/**
 * 数据层：跑得快 API（类型与后端 docs/api.md 契约对齐，规则细则见 backend docs/rules.md）。
 * 组件不直接调用这些函数，一律通过 src/games/running-fast/hooks/ 使用。
 */
import { apiFetch } from './http';
import type { PlayingCardModel } from '@/components/cards/types';

/** 与后端 ComboKind 同一契约：10 种牌型（首期 5 种 + 二期 P3 扩展 5 种，细则见 docs/rules.md） */
export type RunningFastComboKind =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'bomb'
  | 'trio-single'
  | 'trio-pair'
  | 'pair-straight'
  | 'plane'
  | 'plane-single';

/** 座位：真人 + 两台电脑；回合顺序 player → bot-1 → bot-2 */
export type RunningFastSeatId = 'player' | 'bot-1' | 'bot-2';
export type RunningFastBotSeatId = 'bot-1' | 'bot-2';

export interface RunningFastStateView {
  sessionId: string;
  status: 'player_turn' | 'finished';
  playerHand: PlayingCardModel[];
  bots: Array<{ botId: RunningFastBotSeatId; remaining: number }>;
  /** 桌面待压制的牌（null 表示开局尚无人出牌；seat 标明最后出牌者） */
  table: {
    seat: RunningFastSeatId;
    cards: PlayingCardModel[];
    kind: RunningFastComboKind;
  } | null;
  /** 真人是否拥有自由出牌权（开局首手或其余两家连续过牌），必须出牌不能过 */
  freeTurn: boolean;
  /** 终局才有值（rules.md：真人赢记 win，否则 lose，无平局） */
  result: 'win' | 'lose' | null;
  /** 终局才有的值：揭示两名电脑手牌 */
  revealedHands: Record<RunningFastBotSeatId, PlayingCardModel[]> | null;
}

export type RunningFastAction =
  { type: 'play'; cards: PlayingCardModel[] } | { type: 'pass' };

/** 牌型 → 展示文案（纯展示语义，映射层收口）；Partial 配合脏 DTO 运行时降级 */
const KIND_LABEL: Partial<Record<RunningFastComboKind, string>> = {
  single: '单张',
  pair: '对子',
  triple: '三张',
  straight: '顺子',
  bomb: '炸弹',
  'trio-single': '三带一',
  'trio-pair': '三带二',
  'pair-straight': '连对',
  plane: '飞机',
  'plane-single': '飞机带单',
};

/**
 * UI 消费的视图模型：牌型文案由映射层显式给出，UI 不自行解释 kind；
 * 契约类型（RunningFastStateView）不出 api 层，UI 组件只消费本类型。
 */
export interface RunningFastView {
  sessionId: string;
  status: 'player_turn' | 'finished';
  playerHand: PlayingCardModel[];
  bots: Array<{ botId: RunningFastBotSeatId; remaining: number }>;
  /** table 为 null 时桌面为空（自由出牌权）；kindLabel 为牌型展示文案 */
  table: {
    seat: RunningFastSeatId;
    cards: PlayingCardModel[];
    kindLabel: string;
  } | null;
  freeTurn: boolean;
  result: 'win' | 'lose' | null;
  revealedHands: Record<RunningFastBotSeatId, PlayingCardModel[]> | null;
}

/** DTO→视图模型映射（纯函数）：kind→文案收口在此，终局脏 DTO 做显式降级 */
export function toRunningFastView(dto: RunningFastStateView): RunningFastView {
  const finished = dto.status === 'finished';
  const table = dto.table
    ? {
        seat: dto.table.seat,
        cards: dto.table.cards,
        kindLabel: KIND_LABEL[dto.table.kind] ?? '未知牌型',
      }
    : null;
  return {
    sessionId: dto.sessionId,
    status: dto.status,
    playerHand: dto.playerHand,
    bots: dto.bots,
    table,
    freeTurn: dto.freeTurn,
    // 防御（2026-11-29 P1-4 前端口径）：result 白名单校验（契约无 draw，脏值降级为 null
    // 交由 UI 终局兜底提示），revealedHands 缺省归一化为空数组，避免 UI 运行时崩溃
    result:
      finished && (dto.result === 'win' || dto.result === 'lose')
        ? dto.result
        : null,
    revealedHands: finished
      ? {
          'bot-1': dto.revealedHands?.['bot-1'] ?? [],
          'bot-2': dto.revealedHands?.['bot-2'] ?? [],
        }
      : null,
  };
}

/** 开局（signal 用于 hook 卸载时中止请求） */
export function startRunningFastSession(
  opts: { signal?: AbortSignal } = {},
): Promise<RunningFastStateView> {
  return apiFetch<RunningFastStateView>('/running-fast/sessions', {
    method: 'POST',
    signal: opts.signal,
  });
}

/** 提交动作（出牌 / 过牌），响应已推进两名电脑行动到真人回合或终局 */
export function submitRunningFastAction(
  sessionId: string,
  action: RunningFastAction,
  opts: { signal?: AbortSignal } = {},
): Promise<RunningFastStateView> {
  return apiFetch<RunningFastStateView>(
    `/running-fast/sessions/${sessionId}/actions`,
    {
      method: 'POST',
      body: JSON.stringify(action),
      signal: opts.signal,
    },
  );
}
