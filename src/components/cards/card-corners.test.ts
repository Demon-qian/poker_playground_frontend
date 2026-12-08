/**
 * 牌面角标几何约束测试（2026-12-08，十评 P1-5 / 十一评 P1-6）：
 * 角标曾在 h-14 w-10 小牌面被牌边裁切（2282cb2 收口）。jsdom 的 getBoundingClientRect
 * 不实算布局，故对「决定几何的源码参数」做约束断言。
 *
 * 十一评 P1-6：不再用正则从 JSX 提取 className（改用 clsx / 三元时会漏报甚至误报），
 * 改为**固定字符串断言**（与 visual-contract 风格一致）；
 * 浏览器侧 rect 内含已人工核对（见回归验证记录）。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import playingCardSource from './PlayingCard.tsx?raw';

const cssSource = readFileSync(
  resolve(process.cwd(), 'src/index.css'),
  'utf-8',
);

describe('牌面角标几何约束', () => {
  it('两个角标均为正立绝对定位，内边距 4px（top/left/right/bottom-1）', () => {
    expect(playingCardSource).toContain('absolute top-1 left-1');
    expect(playingCardSource).toContain('absolute right-1 bottom-1');
    // 禁止零内边距（会导致贴边裁切）与旋转回退
    expect(playingCardSource).not.toMatch(/\b(top|left|right|bottom)-0\b/);
    expect(playingCardSource).not.toContain('rotate-180');
  });

  it('角标字号上限：基础 ≤ 10px、sm ≤ 12px（牌面变大同步放大）', () => {
    expect(playingCardSource).toContain('text-[10px]');
    expect(playingCardSource).toContain('text-[9px]');
    expect(playingCardSource).toContain('sm:text-[11px]');
    expect(playingCardSource).toContain('sm:text-xs');
    // 禁止更大的显式字号类（≥13px 会撑出 40px 宽的小牌面）：
    // 基础字号只允许 9/10px，sm 字号只允许 11px（sm:text-xs = 12px 单独确认）
    expect(playingCardSource).not.toMatch(/(?<!sm:)text-\[(?!9px|10px)\d+px\]/);
    expect(playingCardSource).not.toMatch(/sm:text-\[(?!11px)\d+px\]/);
  });

  it('牌面电路暗纹为低透明且不拦截事件', () => {
    expect(cssSource).toContain('.card-face-circuit');
    expect(cssSource).toContain('opacity: 0.07');
    expect(playingCardSource).toContain('pointer-events-none');
  });
});
