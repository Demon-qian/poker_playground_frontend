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
  it('index.css：次霓虹、发光 token、质感层类在位，底色压暗（只断言语义标识，不锁精确值）', () => {
    expect(cssSource).toContain('--color-tech-magenta');
    expect(cssSource).toContain('--shadow-glow-cyan');
    expect(cssSource).toContain('--color-arena-bg');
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
 * 第九阶段视觉契约（2026-12-07）：光标氛围层的类名与语义标识。
 * 八评 P1-5：只断言稳定语义标识（类名 / token / aria-hidden / 不隐藏系统指针），
 * 精确媒体查询字符串与 rAF 字面量等实现细节交给 CursorFx.test.tsx 行为测试覆盖。
 */
describe('第九阶段视觉契约（2026-12-07）', () => {
  it('index.css：光晕与面板聚光类在位，reduced-motion 降级语义在位', () => {
    expect(cssSource).toContain('.cursor-halo');
    expect(cssSource).toContain('.spotlight-panel');
    expect(cssSource).toContain('--spot-x');
    expect(cssSource).toContain('prefers-reduced-motion');
  });

  it('CursorFx：aria-hidden 在位、不隐藏系统指针，壳层已挂载', () => {
    const cursorFxSource = readFileSync(
      resolve(process.cwd(), 'src/app/CursorFx.tsx'),
      'utf-8',
    );
    const routerSource = readFileSync(
      resolve(process.cwd(), 'src/app/router.tsx'),
      'utf-8',
    );
    expect(cursorFxSource).toContain('aria-hidden');
    expect(cursorFxSource).toContain('prefers-reduced-motion');
    // 不得隐藏系统指针
    expect(cursorFxSource).not.toContain('cursor: none');
    expect(routerSource).toContain('<CursorFx />');
  });
});

/**
 * 第十阶段视觉契约（2026-12-07）：霓虹指针换皮的语义标识。
 * 保护对象：4 个指针变量在位、保留原生 fallback 语义、**全站不得出现 `cursor: none`**。
 */
describe('第十阶段视觉契约（2026-12-07）', () => {
  it('index.css：4 个指针变量与应用规则在位（只断言语义标识，不锁 Prettier 折行形态）', () => {
    expect(cssSource).toContain('--cursor-arrow');
    expect(cssSource).toContain('--cursor-pointer');
    expect(cssSource).toContain('--cursor-text');
    expect(cssSource).toContain('--cursor-not-allowed');
    // 应用规则：变量被 cursor 声明引用（折行形态由 Prettier 决定，不做精确字符串匹配）
    expect(cssSource).toContain('var(--cursor-arrow)');
    expect(cssSource).toContain('var(--cursor-pointer)');
    expect(cssSource).toContain('var(--cursor-text)');
    expect(cssSource).toContain('var(--cursor-not-allowed)');
  });

  it('指针颜色与 token 联动（data URI 是 token 快照，改 token 须同步此处）', () => {
    // 从 token 定义提取实际色值，再断言 data URI 含其 %23 编码——形成联动而非固化副本
    const token = (name: string): string => {
      const matched = cssSource.match(
        new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`),
      );
      expect(matched, `未找到 token ${name}`).toBeTruthy();
      return matched![1];
    };
    const encoded = (hex: string) => `%23${hex.slice(1).toLowerCase()}`;

    expect(cssSource).toContain(encoded(token('--color-tech-cyan')));
    expect(cssSource).toContain(encoded(token('--color-tech-magenta')));
    expect(cssSource).toContain(encoded(token('--color-text-sub')));
    expect(cssSource).toContain(encoded(token('--color-arena-bg')));
  });

  it('不得隐藏系统指针（无 cursor: none）', () => {
    expect(cssSource).not.toContain('cursor: none');
  });
});

/**
 * 第十一阶段视觉契约（2026-12-08）：霓虹牌面与牌桌线稿。
 * 保护对象：白底可读性决策不回退、牌面质感层类名在位、牌桌水印为单色 mask（颜色仍由 token 提供）。
 */
describe('第十一阶段视觉契约（2026-12-08）', () => {
  it('index.css：牌面质感层与两套牌桌水印类在位', () => {
    expect(cssSource).toContain('.card-neon-frame');
    expect(cssSource).toContain('.card-face-circuit');
    expect(cssSource).toContain('.table-emblem');
    expect(cssSource).toContain('.table-dragon');
    expect(cssSource).toContain('.table-phoenix');
    expect(cssSource).toContain('--table-emblem-mask');
    // mask 线稿为单色描边（%23000），颜色由 token 渐变提供，不是快照副本
    expect(cssSource).toContain("stroke='%23000'");
    // 十评 P0-1/P2-7：水印用隔离上下文 + 负 z，不改写子元素定位；
    // 牌面边框用双类特异性取胜，不依赖声明顺序
    expect(cssSource).toContain('isolation: isolate');
    expect(cssSource).toContain('z-index: -1');
    expect(cssSource).not.toContain('.table-emblem > *');
    expect(cssSource).toContain('.card-holo-glow.card-neon-frame');
  });

  it('PlayingCard：白底与可读性约束不回退，新质感类在位', () => {
    expect(playingCardSource).toContain('bg-gradient-to-b');
    expect(playingCardSource).toContain('text-red-700');
    expect(playingCardSource).toContain('card-holo-text');
    expect(playingCardSource).toContain('card-neon-frame');
    expect(playingCardSource).toContain('card-face-circuit');
    expect(playingCardSource).toContain('NeonCrest');
    // 十评 P0-2：品红路径靠 currentColor 继承链，类名在位才有品红
    expect(playingCardSource).toContain('text-tech-magenta');
    expect(playingCardSource).not.toContain('emerald');
    // 角标两角均正立：实体牌的右下 180° 旋转印刷惯例在屏幕上会被误读为渲染故障，
    // 且曾导致小尺寸下被牌边裁切（2026-12-08 用户反馈收口）
    expect(playingCardSource).not.toContain('rotate-180');
    expect(playingCardSource).toContain('absolute right-1 bottom-1');
  });
});
