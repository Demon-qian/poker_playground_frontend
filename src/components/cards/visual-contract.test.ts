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

/**
 * 第八阶段视觉契约（2026-12-07 七评 P1-5）：升级成果与降级约束的回归保护。
 * 第七阶段断言只守「不回退」，本组守「双霓虹 / 质感层 / reduced-motion 降级」不被误删。
 */
describe('第八阶段视觉契约（2026-12-07）', () => {
  it('index.css：次霓虹、发光 token、质感层类与压暗底色在位', () => {
    expect(cssSource).toContain('--color-tech-magenta');
    expect(cssSource).toContain('--shadow-glow-cyan');
    expect(cssSource).toContain('--color-arena-bg: #05070f');
    expect(cssSource).toContain('.glow-panel');
    expect(cssSource).toContain('.tech-label');
    expect(cssSource).toContain('.cta-chamfer');
    expect(cssSource).toContain('.cta-wrap');
  });

  it('壳层与大厅：MotionConfig reduced-motion 降级与切角 CTA 在位', () => {
    const routerSource = readFileSync(
      resolve(process.cwd(), 'src/app/router.tsx'),
      'utf-8',
    );
    const lobbySource = readFileSync(
      resolve(process.cwd(), 'src/pages/LobbyPage.tsx'),
      'utf-8',
    );
    expect(routerSource).toContain('MotionConfig');
    expect(routerSource).toContain('reducedMotion="user"');
    expect(lobbySource).toContain('reducedMotion="user"');
    expect(lobbySource).toContain('cta-chamfer');
    // 大厅遗留 emerald 硬编码已在第八阶段清理，禁止回退
    expect(lobbySource).not.toContain('emerald');
  });
});

/**
 * 第九阶段视觉契约（2026-12-07）：光标氛围层的类名与「仅指针设备 / reduced-motion」门禁。
 * 保护对象：不隐藏系统指针（不拦截点击）、只动 transform/opacity、触屏与减少动效下整体关闭。
 */
describe('第九阶段视觉契约（2026-12-07）', () => {
  it('index.css：光晕与面板聚光类在位，触屏与 reduced-motion 门禁在位', () => {
    expect(cssSource).toContain('.cursor-halo');
    expect(cssSource).toContain('.spotlight-panel');
    expect(cssSource).toContain('--spot-x');
    expect(cssSource).toContain('(hover: hover) and (pointer: fine)');
    expect(cssSource).toContain('(prefers-reduced-motion: reduce)');
  });

  it('CursorFx：门禁判断与不拦截事件在位，壳层已挂载', () => {
    const cursorFxSource = readFileSync(
      resolve(process.cwd(), 'src/app/CursorFx.tsx'),
      'utf-8',
    );
    const routerSource = readFileSync(
      resolve(process.cwd(), 'src/app/router.tsx'),
      'utf-8',
    );
    expect(cursorFxSource).toContain('(hover: hover) and (pointer: fine)');
    expect(cursorFxSource).toContain('(prefers-reduced-motion: reduce)');
    expect(cursorFxSource).toContain('aria-hidden');
    expect(cursorFxSource).toContain('requestAnimationFrame');
    // 不得隐藏系统指针
    expect(cursorFxSource).not.toContain('cursor: none');
    expect(routerSource).toContain('<CursorFx />');
  });
});
