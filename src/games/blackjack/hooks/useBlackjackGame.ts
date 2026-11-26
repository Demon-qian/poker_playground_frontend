import { useCallback, useRef, useState } from 'react';
import { playBlackjackAction, startBlackjackSession } from '../../../api/blackjack';
import type { BlackjackAction, BlackjackStateView } from '../../../api/blackjack';

type BlackjackPhase = 'idle' | 'playing' | 'settled';

/**
 * 21 点游戏状态机（前端应用层）：
 * - 组件只从这里读写状态、触发操作，不直接调用 src/api/
 * - 规则判定在后端，前端只展示后端返回的状态，不自行算点
 * - phase 由 state 派生（单一事实源是 state.status），不单独维护镜像 state
 * - start/act 用同步 ref 做重入保护：请求进行中重复触发直接忽略，杜绝并发请求
 *   与「旧响应覆盖新状态」（busy 是异步 state，回调内判断必须走 ref）
 * TODO：接登录流程后，在调用前注入 access_token（setAccessToken），与 AuthContext 对齐
 */
export function useBlackjackGame() {
  const [state, setState] = useState<BlackjackStateView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);

  const phase: BlackjackPhase = !state
    ? 'idle'
    : state.status === 'finished'
      ? 'settled'
      : 'playing';

  const start = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setError(null);
    try {
      setState(await startBlackjackSession());
    } catch (e) {
      setError(e instanceof Error ? e.message : '开局失败');
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }, []);

  const act = useCallback(
    async (action: BlackjackAction) => {
      if (inFlightRef.current || !state || state.status === 'finished') return;
      inFlightRef.current = true;
      setBusy(true);
      setError(null);
      try {
        setState(await playBlackjackAction(state.sessionId, action));
      } catch (e) {
        setError(e instanceof Error ? e.message : '操作失败');
      } finally {
        inFlightRef.current = false;
        setBusy(false);
      }
    },
    [state],
  );

  return { phase, state, error, busy, start, act };
}
