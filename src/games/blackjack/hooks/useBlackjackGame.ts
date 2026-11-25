import { useCallback, useState } from 'react';
import { playBlackjackAction, startBlackjackSession } from '../../../api/blackjack';
import type { BlackjackAction, BlackjackStateView } from '../../../api/blackjack';

type BlackjackPhase = 'idle' | 'playing' | 'settled';

/**
 * 21 点游戏状态机（前端应用层）：
 * - 组件只从这里读写状态、触发操作，不直接调用 src/api/
 * - 规则判定在后端，前端只展示后端返回的状态，不自行算点
 * TODO：接登录流程后，在调用前注入 access_token（setAccessToken）
 */
export function useBlackjackGame() {
  const [phase, setPhase] = useState<BlackjackPhase>('idle');
  const [state, setState] = useState<BlackjackStateView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const applyState = useCallback((next: BlackjackStateView) => {
    setState(next);
    setPhase(next.status === 'finished' ? 'settled' : 'playing');
  }, []);

  const start = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      applyState(await startBlackjackSession());
    } catch (e) {
      setError(e instanceof Error ? e.message : '开局失败');
    } finally {
      setBusy(false);
    }
  }, [applyState]);

  const act = useCallback(
    async (action: BlackjackAction) => {
      if (!state || state.status === 'finished') return;
      setBusy(true);
      setError(null);
      try {
        applyState(await playBlackjackAction(state.sessionId, action));
      } catch (e) {
        setError(e instanceof Error ? e.message : '操作失败');
      } finally {
        setBusy(false);
      }
    },
    [applyState, state],
  );

  return { phase, state, error, busy, start, act };
}
