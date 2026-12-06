/**
 * 视觉契约测试（2026-12-02 第七阶段评审第 7 条）：
 * 现有单测只验证 aria 语义，样式本身无回归保护——本文件用 node:fs 读源码做轻量断言，
 * 防止后续误回退到第六阶段绿绒布桌 / emerald 牌背 / rgba 硬编码。
 * 注意：index.css 不用 ?raw 导入——vitest 默认 css:false 会把 CSS 模块替换成空对象。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import playingCardSource from './PlayingCard.tsx?raw';

// vitest 以仓库根（frontend/）为 cwd；import.meta.url 在 vitest 模块管道中非 file 协议，不能用
const cssSource = readFileSync(
  resolve(process.cwd(), 'src/index.css'),
  'utf-8',
);

describe('牌桌与扑克牌视觉契约（第七阶段）', () => {
  it('index.css：全息数字桌——table-green token 已退场，牌桌霓虹与牌面工具类存在', () => {
    expect(cssSource).not.toContain('table-green');
    expect(cssSource).toContain('.poker-table');
    expect(cssSource).toContain('card-holo-glow');
    expect(cssSource).toContain('card-holo-text');
    expect(cssSource).toContain('card-circuit');
  });

  it('PlayingCard：霓虹牌面/牌背关键类在位，无 emerald 与 rgba 科技青硬编码', () => {
    expect(playingCardSource).toContain('bg-panel-2');
    expect(playingCardSource).toContain('border-tech-cyan');
    expect(playingCardSource).toContain('bg-gradient-to-b');
    expect(playingCardSource).toContain('card-holo-glow');
    expect(playingCardSource).toContain('card-circuit');
    expect(playingCardSource).toContain('text-red-700');
    expect(playingCardSource).not.toContain('emerald');
    expect(playingCardSource).not.toContain('rgba(0,229,255');
    expect(playingCardSource).not.toContain('text-red-600');
  });
});
