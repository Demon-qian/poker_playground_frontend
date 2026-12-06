import { describe, expect, it } from 'vitest';
import { toRunningFastView } from './running-fast';
import type { RunningFastStateView } from './running-fast';

const playingDto: RunningFastStateView = {
  sessionId: 's1',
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
  table: { seat: 'bot-1', cards: [{ rank: '7', suit: 'C' }], kind: 'single' },
  freeTurn: false,
  result: null,
  revealedHands: null,
};

const finishedDto: RunningFastStateView = {
  sessionId: 's1',
  status: 'finished',
  playerHand: [],
  bots: [
    { botId: 'bot-1', remaining: 4 },
    { botId: 'bot-2', remaining: 9 },
  ],
  table: { seat: 'player', cards: [{ rank: '2', suit: 'H' }], kind: 'single' },
  freeTurn: false,
  result: 'win',
  revealedHands: {
    'bot-1': [{ rank: 'A', suit: 'S' }],
    'bot-2': [{ rank: 'K', suit: 'D' }],
  },
};

describe('toRunningFastView（DTO→视图模型映射）', () => {
  it('玩家回合：table 透传且 kind 映射为展示文案', () => {
    const view = toRunningFastView(playingDto);
    expect(view.table).toEqual({
      seat: 'bot-1',
      cards: playingDto.table!.cards,
      kindLabel: '单张',
    });
  });

  it('10 种牌型文案映射齐全（kind→kindLabel，UI 不自行解释 kind）', () => {
    const kinds = [
      'single',
      'pair',
      'triple',
      'straight',
      'bomb',
      'trio-single',
      'trio-pair',
      'pair-straight',
      'plane',
      'plane-single',
    ] as const;
    const labels = [
      '单张',
      '对子',
      '三张',
      '顺子',
      '炸弹',
      '三带一',
      '三带二',
      '连对',
      '飞机',
      '飞机带单',
    ];
    kinds.forEach((kind, i) => {
      const view = toRunningFastView({
        ...playingDto,
        table: { ...playingDto.table!, kind },
      });
      expect(view.table?.kindLabel).toBe(labels[i]);
    });
  });

  it('玩家回合：result / revealedHands 不暴露（恒为 null，即使 DTO 携带脏值）', () => {
    const dirty: RunningFastStateView = {
      ...playingDto,
      result: 'win',
      revealedHands: { 'bot-1': [], 'bot-2': [] },
    };
    const view = toRunningFastView(dirty);
    expect(view.result).toBeNull();
    expect(view.revealedHands).toBeNull();
  });

  it('终局：result 与 revealedHands 原样暴露', () => {
    const view = toRunningFastView(finishedDto);
    expect(view.result).toBe('win');
    expect(view.revealedHands).toEqual({
      'bot-1': [{ rank: 'A', suit: 'S' }],
      'bot-2': [{ rank: 'K', suit: 'D' }],
    });
  });

  it('终局防御（P1-4 前端口径）：result 非 win/lose 脏值降级 null（UI 兜底），revealedHands 缺省归一化为空数组', () => {
    // result / revealedHands 双缺失
    const dirty: RunningFastStateView = {
      ...finishedDto,
      result: null,
      revealedHands: null,
    };
    const view = toRunningFastView(dirty);
    expect(view.result).toBeNull();
    expect(view.revealedHands).toEqual({ 'bot-1': [], 'bot-2': [] });
    expect(view.status).toBe('finished');

    // result 脏值（契约外字面量）+ revealedHands 缺一个 bot
    const dirty2 = {
      ...finishedDto,
      result: 'draw' as unknown as RunningFastStateView['result'],
      revealedHands: {
        'bot-1': [{ rank: 'A', suit: 'S' }],
      } as RunningFastStateView['revealedHands'],
    };
    const view2 = toRunningFastView(dirty2);
    expect(view2.result).toBeNull();
    expect(view2.revealedHands).toEqual({
      'bot-1': [{ rank: 'A', suit: 'S' }],
      'bot-2': [],
    });
  });

  it('table 为 null（开局尚无人出牌）时原样透传，freeTurn 语义透传', () => {
    const opening: RunningFastStateView = {
      ...playingDto,
      table: null,
      freeTurn: true,
    };
    const view = toRunningFastView(opening);
    expect(view.table).toBeNull();
    expect(view.freeTurn).toBe(true);
  });

  it('透传不涉及展示语义的字段（sessionId / status / 手牌 / bots）', () => {
    const view = toRunningFastView(finishedDto);
    expect(view.sessionId).toBe('s1');
    expect(view.status).toBe('finished');
    expect(view.playerHand).toEqual(finishedDto.playerHand);
    expect(view.bots).toEqual(finishedDto.bots);
  });
});
