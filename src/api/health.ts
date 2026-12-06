/**
 * 数据层：健康检查 API（大厅联调展示用）。
 */
import { apiFetch } from './http';

export interface HealthView {
  status: string;
}

export function getHealth(
  opts: { signal?: AbortSignal } = {},
): Promise<HealthView> {
  // health 是公开接口：跳过 401 恢复链路，避免异常响应触发游客注册
  return apiFetch<HealthView>('/health', {
    skipAuthRetry: true,
    signal: opts.signal,
  });
}
