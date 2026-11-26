/**
 * 数据层：健康检查 API（大厅联调展示用）。
 */
import { apiFetch } from './http';

export interface HealthView {
  status: string;
}

export function getHealth(opts: { signal?: AbortSignal } = {}): Promise<HealthView> {
  return apiFetch<HealthView>('/health', { signal: opts.signal });
}
