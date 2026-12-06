import { describe, expect, it } from 'vitest';
import { toBlackjackView } from './blackjack';
import type { BlackjackStateView } from './blackjack';

const playingDto: BlackjackStateView = {
  sessionId: 's1',
  status: 'player_turn',
  playerHand: [
    { rank: 'A', suit: 'S' },
    { rank: 'K', suit: 'H' },
  ],
  playerScore: 21,
  dealerHand: [{ rank: '9', suit: 'D' }],
  dealerScore: null,
  result: null,
};

const finishedDto: BlackjackStateView = {
  sessionId: 's1',
  status: 'finished',
  playerHand: [{ rank: 'A', suit: 'S' }],
  playerScore: 20,
  dealerHand: [
    { rank: '9', suit: 'D' },
    { rank: 'Q', suit: 'C' },
  ],
  dealerScore: 19,
  result: 'win',
};

describe('toBlackjackView（DTO→视图模型映射）', () => {
  it('玩家回合：庄家区只暴露明牌 1 张 + 暗牌计数 1', () => {
    const view = toBlackjackView(playingDto);
    expect(view.dealerHand).toHaveLength(1);
    expect(view.dealerHand).toEqual([{ rank: '9', suit: 'D' }]);
    expect(view.dealerHiddenCount).toBe(1);
  });

  it('玩家回合：dealerScore / result 不暴露（恒为 null，即使 DTO 携带脏值）', () => {
    const dirty: BlackjackStateView = {
      ...playingDto,
      dealerScore: 99,
      result: 'lose',
    };
    const view = toBlackjackView(dirty);
    expect(view.dealerScore).toBeNull();
    expect(view.result).toBeNull();
  });

  it('终局：庄家全部手牌翻明，暗牌计数归零', () => {
    const view = toBlackjackView(finishedDto);
    expect(view.dealerHand).toHaveLength(2);
    expect(view.dealerHiddenCount).toBe(0);
  });

  it('终局：dealerScore / result 原样暴露', () => {
    const view = toBlackjackView(finishedDto);
    expect(view.dealerScore).toBe(19);
    expect(view.result).toBe('win');
  });

  it('终局防御：result 缺失时保留 null（不编造结果，由 UI 层兜底提示并引导重开）', () => {
    const dirty: BlackjackStateView = { ...finishedDto, result: null };
    const view = toBlackjackView(dirty);
    expect(view.status).toBe('finished');
    expect(view.result).toBeNull();
    expect(view.dealerScore).toBe(19);
    expect(view.dealerHiddenCount).toBe(0);
  });

  it('透传不涉及展示语义的字段（sessionId / status / 玩家手牌点数）', () => {
    const view = toBlackjackView(finishedDto);
    expect(view.sessionId).toBe('s1');
    expect(view.status).toBe('finished');
    expect(view.playerHand).toEqual(finishedDto.playerHand);
    expect(view.playerScore).toBe(20);
  });

  it('防御降级：玩家回合 DTO 违约携带多张庄家牌时，首张视为明牌、其余计入暗牌', () => {
    const violated: BlackjackStateView = {
      ...playingDto,
      dealerHand: [
        { rank: '9', suit: 'D' },
        { rank: '5', suit: 'C' },
      ],
    };
    const view = toBlackjackView(violated);
    expect(view.dealerHand).toEqual([{ rank: '9', suit: 'D' }]);
    expect(view.dealerHiddenCount).toBe(1);
  });
});
