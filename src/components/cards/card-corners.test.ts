/**
 * 牌面角标几何约束测试（2026-12-08，十评 P1-5）：
 * 角标曾在 h-14 w-10 小牌面被牌边裁切（2282cb2 收口）。jsdom 的 getBoundingClientRect
 * 不实算布局，故这里对「决定几何的源码参数」做约束断言：绝对定位 + inset ≥ 4px +
 * 字号上限（基础 ≤ 10px / sm ≤ 12px，sm 断点牌面也更大）。浏览器侧 rect 内含已人工核对。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import playingCardSource from './PlayingCard.tsx?raw';

const cssSource = readFileSync(
  resolve(process.cwd(), 'src/index.css'),
  'utf-8',
);

/** 提取两处角标 className 模板字符串（含 absolute 定位） */
function cornerClasses(): string[] {
  return [
    ...playingCardSource.matchAll(/className=\{`([^`]*absolute[^`]*)`\}/g),
  ]
    .map((m) => m[1])
    .filter((c) => c.includes('leading-none'));
}

describe('牌面角标几何约束', () => {
  it('恰好两个角标，均绝对定位且两轴 inset 为 1（4px）', () => {
    const corners = cornerClasses();
    expect(corners).toHaveLength(2);
    for (const classes of corners) {
      expect(classes).toContain('absolute');
      expect(classes).toMatch(/\b(top|bottom)-1\b/);
      expect(classes).toMatch(/\b(left|right)-1\b/);
    }
    expect(corners.some((c) => c.includes('top-1 left-1'))).toBe(true);
    expect(corners.some((c) => c.includes('right-1 bottom-1'))).toBe(true);
  });

  it('角标字号上限：基础 ≤ 10px、sm ≤ 12px（牌面变大同步放大）', () => {
    // 显式 px 字号（text-[Npx] / sm:text-[Npx]）
    const sizes = [
      ...playingCardSource.matchAll(/(sm:)?text-\[(\d+)px\]/g),
    ].map((m) => ({ sm: Boolean(m[1]), px: Number(m[2]) }));
    expect(sizes.length).toBeGreaterThan(0);
    for (const { sm, px } of sizes) {
      expect(px).toBeLessThanOrEqual(sm ? 11 : 10);
    }
    // sm:text-xs = 12px（Tailwind 固定值），单独确认没有更大的字号类
    expect(playingCardSource).toContain('sm:text-xs');
    expect(playingCardSource).not.toMatch(/text-\[(?:1[3-9]|[2-9]\d)px\]/);
  });

  it('牌面电路暗纹为低透明且不拦截事件', () => {
    expect(cssSource).toContain('.card-face-circuit');
    const block =
      cssSource.match(/\.card-face-circuit\s*\{([^}]*)\}/)?.[1] ?? '';
    const opacity = Number(block.match(/opacity:\s*([\d.]+)/)?.[1] ?? NaN);
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThanOrEqual(0.1);
    expect(playingCardSource).toContain('pointer-events-none');
  });
});
