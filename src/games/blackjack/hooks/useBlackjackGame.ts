import { useCallback, useEffect, useRef, useState } from 'react';
import {
  playBlackjackAction,
  startBlackjackSession,
  toBlackjackView,
} from '@/api/blackjack';
import { ApiError } from '@/api/http';
import type { BlackjackAction, BlackjackView } from '@/api/blackjack';

type BlackjackPhase = 'idle' | 'playing' | 'settled';

/** 结构化错误：UI 可展示 message，也可按 status 区分 401（重登）/ 400（提示）/ 0（网络） */
export interface BlackjackGameError {
  message: string;
  /** ApiError.status；0 表示网络层失败（未到达后端） */
  status: number;
}

/** 统一把异常转成结构化错误，避免 status 在 hook 边界被 message 化丢弃 */
function toGameError(e: unknown, fallback: string): BlackjackGameError {
  if (e instanceof ApiError) return { message: e.message, status: e.status };
  if (e instanceof Error && e.message) return { message: e.message, status: 0 };
  return { message: fallback, status: 0 };
}

/**
 * 21 点游戏状态机（前端应用层）：
 * - 组件只从这里读写状态、触发操作，不直接调用 src/api/
 * - 规则判定在后端，前端只展示后端返回的状态，不自行算点
 * - phase 由 state 派生（单一事实源是 state.status），不单独维护镜像 state
 * - start/act 用同步 ref 做重入保护：请求进行中重复触发直接忽略，杜绝并发请求
 *   与「旧响应覆盖新状态」（busy 是异步 state，回调内判断必须走 ref）
 * - start 在已有对局（playing / settled）时忽略，防重复开局悬空旧 session；
 *   重开一局走显式 reset() → idle → start()
 * - act 收到 404（会话失效：后端重启丢局）时清空 state/stateRef 回到 idle，
 *   错误条与「重新开局」并存，旧牌桌不再可操作、失效 session 不会被重复请求
 * - 组件卸载时 abort 进行中的请求并跳过 setState，避免卸载后更新；
 *   成功分支同样检查 signal.aborted：覆盖「卸载→重挂载」窗口内旧响应晚到，
 *   防止旧请求结果写进重挂载实例的状态（2026-11-29 整改）
 * TODO：AuthContext 落地后，token 注入与 401 静默重登重试统一收口在 api/ 层
 * （setAccessToken 当前即为联调注入点），游戏 hook 不自行处理认证
 */
export function useBlackjackGame() {
  const [state, setState] = useState<BlackjackView | null>(null);
  const [error, setError] = useState<BlackjackGameError | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);
  const disposedRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  /** act 用 ref 读最新 state，回调引用保持稳定（不随 state 更新重建）；
   *  ref 只在本 hook 的回调内写入（state 的唯一更新来源），不在 render 期间写 */
  const stateRef = useRef<BlackjackView | null>(null);

  useEffect(() => {
    // StrictMode 开发模式会「挂载 → 模拟卸载 → 再挂载」，
    // 重挂载时必须复位 disposedRef，否则后续所有响应被永久丢弃、busy 卡死
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
      controllerRef.current?.abort();
    };
  }, []);

  const phase: BlackjackPhase = !state
    ? 'idle'
    : state.status === 'finished'
      ? 'settled'
      : 'playing';

  const start = useCallback(async () => {
    if (inFlightRef.current || stateRef.current) return;
    inFlightRef.current = true;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError(null);
    try {
      const next = await startBlackjackSession({ signal: controller.signal });
      if (disposedRef.current || controller.signal.aborted) return;
      const view = toBlackjackView(next);
      stateRef.current = view;
      setState(view);
    } catch (e) {
      if (disposedRef.current || controller.signal.aborted) return;
      setError(toGameError(e, '开局失败'));
    } finally {
      inFlightRef.current = false;
      controllerRef.current = null;
      if (!disposedRef.current && !controller.signal.aborted) setBusy(false);
    }
  }, []);

  const act = useCallback(async (action: BlackjackAction) => {
    const current = stateRef.current;
    if (inFlightRef.current || !current || current.status === 'finished')
      return;
    inFlightRef.current = true;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError(null);
    try {
      const next = await playBlackjackAction(current.sessionId, action, {
        signal: controller.signal,
      });
      if (disposedRef.current || controller.signal.aborted) return;
      const view = toBlackjackView(next);
      stateRef.current = view;
      setState(view);
    } catch (e) {
      if (disposedRef.current || controller.signal.aborted) return;
      const err = toGameError(e, '操作失败');
      if (err.status === 404) {
        // 会话失效（后端重启丢局）：清空旧牌桌回到 idle，旧操作按钮随之消失，
        // 避免错误条与旧牌桌并存时继续向已失效 session 发请求（每次都 404）
        stateRef.current = null;
        setState(null);
      }
      setError(err);
    } finally {
      inFlightRef.current = false;
      controllerRef.current = null;
      if (!disposedRef.current && !controller.signal.aborted) setBusy(false);
    }
  }, []);

  /** 显式重置：回到 idle 并清错误，允许重新开局（终局后重开一局的唯一入口） */
  const reset = useCallback(() => {
    if (inFlightRef.current) return;
    stateRef.current = null;
    setState(null);
    setError(null);
  }, []);

  return { phase, state, error, busy, start, act, reset };
}
