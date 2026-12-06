import { useCallback, useEffect, useRef, useState } from 'react';
import {
  startRunningFastSession,
  submitRunningFastAction,
  toRunningFastView,
} from '@/api/running-fast';
import type { RunningFastAction, RunningFastView } from '@/api/running-fast';
import { ApiError } from '@/api/http';

type RunningFastPhase = 'idle' | 'playing' | 'settled';

/** 结构化错误：UI 可展示 message，也可按 status 区分 401（重登）/ 400（提示）/ 0（网络） */
export interface RunningFastGameError {
  message: string;
  /** ApiError.status；0 表示网络层失败（未到达后端） */
  status: number;
}

/** 统一把异常转成结构化错误，避免 status 在 hook 边界被 message 化丢弃 */
function toGameError(e: unknown, fallback: string): RunningFastGameError {
  if (e instanceof ApiError) return { message: e.message, status: e.status };
  if (e instanceof Error && e.message) return { message: e.message, status: 0 };
  return { message: fallback, status: 0 };
}

/**
 * 跑得快游戏状态机（前端应用层），防护模式与 useBlackjackGame 一致：
 * - 组件只从这里读写状态、触发操作，不直接调用 src/api/
 * - 规则判定在后端（牌型/压制/自由出牌权），前端只展示后端返回的状态
 * - phase 由 state 派生（单一事实源是 state.status），不单独维护镜像 state
 * - start/act 用同步 ref 做重入保护：请求进行中重复触发直接忽略
 * - start 在已有对局（playing / settled）时忽略；重开一局走显式 reset() → idle → start()
 * - act 收到 404（会话失效：后端重启丢局）时清空 state/stateRef 回到 idle
 * - 组件卸载时 abort 进行中的请求；成功分支同样检查 signal.aborted，
 *   覆盖「卸载→重挂载」窗口内旧响应晚到的竞态
 */
export function useRunningFastGame() {
  const [state, setState] = useState<RunningFastView | null>(null);
  const [error, setError] = useState<RunningFastGameError | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);
  const disposedRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  /** act 用 ref 读最新 state，回调引用保持稳定；ref 只在本 hook 的回调内写入 */
  const stateRef = useRef<RunningFastView | null>(null);

  useEffect(() => {
    // StrictMode 双挂载：重挂载时必须复位 disposedRef，否则响应被永久丢弃、busy 卡死
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
      controllerRef.current?.abort();
    };
  }, []);

  const phase: RunningFastPhase = !state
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
      const next = await startRunningFastSession({ signal: controller.signal });
      if (disposedRef.current || controller.signal.aborted) return;
      const view = toRunningFastView(next);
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

  const act = useCallback(async (action: RunningFastAction) => {
    const current = stateRef.current;
    if (inFlightRef.current || !current || current.status === 'finished')
      return;
    inFlightRef.current = true;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError(null);
    try {
      const next = await submitRunningFastAction(current.sessionId, action, {
        signal: controller.signal,
      });
      if (disposedRef.current || controller.signal.aborted) return;
      const view = toRunningFastView(next);
      stateRef.current = view;
      setState(view);
    } catch (e) {
      if (disposedRef.current || controller.signal.aborted) return;
      const err = toGameError(e, '操作失败');
      if (err.status === 404) {
        // 会话失效（后端重启丢局）：清空旧牌桌回到 idle，旧操作不再可用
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
