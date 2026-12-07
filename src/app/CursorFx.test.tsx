import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CursorFx } from './CursorFx';

/**
 * CursorFx 行为测试（八评 P1-4）：门禁分支、动态同步、卸载清理、transform 写入。
 * jsdom 默认没有 matchMedia / requestAnimationFrame 行为，这里按分支 mock。
 */

type Mql = { matches: boolean; listeners: Array<() => void> };

function makeMql(matches: boolean): Mql & MediaQueryList {
  const mql = {
    matches,
    listeners: [] as Array<() => void>,
    addEventListener: vi.fn((_type: string, listener: () => void) => {
      mql.listeners.push(listener);
    }),
    removeEventListener: vi.fn(),
  };
  return mql as unknown as Mql & MediaQueryList;
}

/** 触发某个媒体查询的 change 回调（模拟系统设置 / 外接鼠标变化） */
function fireChange(mql: Mql, matches: boolean): void {
  mql.matches = matches;
  for (const listener of mql.listeners) listener();
}

let fine: Mql & MediaQueryList;
let reduced: Mql & MediaQueryList;
let rafCallback: FrameRequestCallback | null = null;
let addSpy: ReturnType<typeof vi.spyOn>;
let removeSpy: ReturnType<typeof vi.spyOn>;
let cancelSpy: ReturnType<typeof vi.spyOn>;

function installMatchMedia(
  fineMatches: boolean,
  reducedMatches: boolean,
): void {
  fine = makeMql(fineMatches);
  reduced = makeMql(reducedMatches);
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) =>
      query.includes('pointer') ? fine : reduced,
    ),
  });
}

beforeEach(() => {
  rafCallback = null;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    rafCallback = cb;
    return 1;
  });
  cancelSpy = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation(() => undefined);
  addSpy = vi.spyOn(window, 'addEventListener');
  removeSpy = vi.spyOn(window, 'removeEventListener');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  // 还原 jsdom 默认（无 matchMedia）
  Reflect.deleteProperty(window, 'matchMedia');
});

describe('CursorFx', () => {
  it('matchMedia 缺失（jsdom / 老环境）时不注册 mousemove', () => {
    render(<CursorFx />);
    const moveCalls = addSpy.mock.calls.filter(
      (call: readonly unknown[]) => call[0] === 'mousemove',
    );
    expect(moveCalls).toHaveLength(0);
  });

  it('reduced-motion 开启时不注册 mousemove', () => {
    installMatchMedia(true, true);
    render(<CursorFx />);
    expect(
      addSpy.mock.calls.filter(
        (call: readonly unknown[]) => call[0] === 'mousemove',
      ),
    ).toHaveLength(0);
  });

  it('指针设备 + 非 reduced-motion：mousemove 后写入 translate3d，卸载时清理监听与 rAF', () => {
    installMatchMedia(true, false);
    const { container, unmount } = render(<CursorFx />);
    const halo = container.querySelector('.cursor-halo') as HTMLElement;
    expect(halo).toBeTruthy();
    expect(halo.getAttribute('aria-hidden')).toBe('true');
    expect(
      addSpy.mock.calls.filter(
        (call: readonly unknown[]) => call[0] === 'mousemove',
      ),
    ).toHaveLength(1);

    // mousemove → 排队 rAF；执行 rAF 后光晕 transform 被写入
    window.dispatchEvent(
      new MouseEvent('mousemove', { clientX: 120, clientY: 80 }),
    );
    expect(rafCallback).not.toBeNull();
    rafCallback?.(0);
    // jsdom 会把 translate3d 的 0 归一化为 0px，用正则兼容
    expect(halo.style.transform).toMatch(/translate3d\(120px, 80px, 0(px)?\)/);
    expect(halo.style.opacity).toBe('1');

    // 再次移动产生新 rAF，卸载时应 cancelAnimationFrame + removeEventListener
    window.dispatchEvent(
      new MouseEvent('mousemove', { clientX: 10, clientY: 10 }),
    );
    unmount();
    expect(cancelSpy).toHaveBeenCalled();
    expect(
      removeSpy.mock.calls.filter(
        (call: readonly unknown[]) => call[0] === 'mousemove',
      ),
    ).toHaveLength(1);
  });

  it('媒体查询动态变化：开启 reduced-motion 即卸载监听，关闭后重新挂载', () => {
    installMatchMedia(true, false);
    render(<CursorFx />);
    expect(
      addSpy.mock.calls.filter(
        (call: readonly unknown[]) => call[0] === 'mousemove',
      ),
    ).toHaveLength(1);

    // 系统开启「减少动效」→ 立即卸载
    fireChange(reduced, true);
    expect(
      removeSpy.mock.calls.filter(
        (call: readonly unknown[]) => call[0] === 'mousemove',
      ),
    ).toHaveLength(1);

    // 关闭「减少动效」→ 重新挂载
    fireChange(reduced, false);
    expect(
      addSpy.mock.calls.filter(
        (call: readonly unknown[]) => call[0] === 'mousemove',
      ),
    ).toHaveLength(2);
  });
});
