import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  formatRecordTime,
  gameLabel,
  toGameRecordView,
  toGameTypeParam,
} from './game-records';
import type { GameRecordDto } from './game-records';

const recordDto: GameRecordDto = {
  id: 8,
  sessionId: 'abcd-1234',
  gameType: 'running-fast',
  playerId: 3,
  result: 'lose',
  startedAt: '2026-11-29T08:00:05.000Z',
  endedAt: '2026-11-29T08:01:37.000Z',
  createdAt: '2026-11-29T08:01:37.000Z',
};

describe('game-records 映射（DTO→视图模型）', () => {
  it('game_type → 展示名收口（含未登记类型原样透传）', () => {
    expect(gameLabel('blackjack')).toBe('21 点');
    expect(gameLabel('running-fast')).toBe('跑得快');
    expect(gameLabel('future-game')).toBe('future-game');
  });

  it('toGameTypeParam：all 不带参数，具体类型原样传递', () => {
    expect(toGameTypeParam('all')).toBeUndefined();
    expect(toGameTypeParam('blackjack')).toBe('blackjack');
    expect(toGameTypeParam('running-fast')).toBe('running-fast');
  });

  it('toGameRecordView：结果与时间映射齐全', () => {
    const view = toGameRecordView(recordDto);
    expect(view.gameLabel).toBe('跑得快');
    expect(view.resultKind).toBe('lose');
    expect(view.resultLabel).toBe('失败');
    expect(view.startedAtText).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(view.durationText).toBe('92 秒');
  });

  it('result 白名单：契约外字面量归一为 unknown（灰色徽标），不抛错', () => {
    const dirty = toGameRecordView({ ...recordDto, result: 'weird' });
    expect(dirty.resultKind).toBe('unknown');
    expect(dirty.resultLabel).toBe('未知');
    expect(toGameRecordView({ ...recordDto, result: 'win' }).resultLabel).toBe(
      '胜利',
    );
    expect(toGameRecordView({ ...recordDto, result: 'draw' }).resultLabel).toBe(
      '平局',
    );
  });

  it('时间非法 / 结束早于开始：显示占位、时长为 null，不抛错', () => {
    expect(formatRecordTime('not-a-date')).toBe('—');
    expect(
      toGameRecordView({ ...recordDto, startedAt: 'garbage' }).startedAtText,
    ).toBe('—');
    expect(
      toGameRecordView({ ...recordDto, startedAt: 'garbage' }).durationText,
    ).toBeNull();
    expect(
      formatDuration('2026-11-29T08:01:37.000Z', '2026-11-29T08:00:05.000Z'),
    ).toBeNull();
  });
});
