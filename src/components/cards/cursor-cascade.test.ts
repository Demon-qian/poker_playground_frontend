/**
 * 指针层叠行为测试（2026-12-08，九评 P1-3 + P0-1 守护）：
 * 把真实 index.css 注入测试环境（vitest 自带 jsdom），按 CSS 特异性实算各元素的 cursor——
 * 字符串断言查不出的层叠陷阱（禁用输入框显示 I 形）由本测试自动发现。
 *
 * 说明：
 * - 去掉 `@import 'tailwindcss'`（jsdom 不联网），其余规则原样注入
 * - jsdom 不解析 `var()`，故用 :root 中的实际 url 值替换 var(--cursor-*)
 * - jsdom 的 getComputedStyle 支持 cursor 且遵循特异性（已实测）
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const cssSource = readFileSync(
  resolve(process.cwd(), 'src/index.css'),
  'utf-8',
);

/** 去掉 @import，并把 var(--cursor-*) 替换为 :root 中的实际 url 值 */
function buildCss(): string {
  let css = cssSource.replace(/@import[^;]+;/, '');
  const vars: Record<string, string> = {};
  for (const m of css.matchAll(/(--cursor-[a-z-]+):\s*(url\([^;]+\));/g)) {
    vars[m[1]] = m[2];
  }
  for (const [name, value] of Object.entries(vars)) {
    css = css.split(`var(${name})`).join(value);
  }
  return css;
}

let styleEl: HTMLStyleElement | null = null;
let host: HTMLDivElement | null = null;

/** 注入样式 + 挂载探针元素（每个用例独立挂载，afterEach 清理） */
function mount(): void {
  styleEl = document.createElement('style');
  styleEl.textContent = buildCss();
  document.head.appendChild(styleEl);

  host = document.createElement('div');
  host.innerHTML = `
    <a id="link" href="#">link</a>
    <button id="btn">btn</button>
    <button id="btn-disabled" disabled>btn</button>
    <input id="text" type="text" />
    <input id="text-disabled" type="text" disabled />
    <input id="text-aria" type="text" aria-disabled="true" />
    <textarea id="textarea"></textarea>
  `;
  document.body.appendChild(host);
}

afterEach(() => {
  styleEl?.remove();
  host?.remove();
  styleEl = null;
  host = null;
});

function cursorOf(selector: string): string {
  const el = document.querySelector(selector);
  if (!el) throw new Error(`元素不存在：${selector}`);
  return getComputedStyle(el).cursor;
}

/** 判定指针颜色（data URI 内为 %23 编码的 token 快照） */
function tone(cursor: string): 'cyan' | 'magenta' | 'gray' | 'other' {
  if (cursor.includes('%2300e5ff')) return 'cyan';
  if (cursor.includes('%23ff2d95')) return 'magenta';
  if (cursor.includes('%239aa6b8')) return 'gray';
  return 'other';
}

describe('霓虹指针层叠（jsdom 实算 cursor）', () => {
  it('html 默认箭头为青色 SVG 指针', () => {
    mount();
    const cursor = getComputedStyle(document.documentElement).cursor;
    expect(cursor).toContain('data:image/svg+xml');
    expect(tone(cursor)).toBe('cyan');
  });

  it('可点击元素（链接 / 按钮）为品红指针', () => {
    mount();
    expect(tone(cursorOf('#link'))).toBe('magenta');
    expect(tone(cursorOf('#btn'))).toBe('magenta');
  });

  it('可用文本输入为青色 I 形指针', () => {
    mount();
    expect(tone(cursorOf('#text'))).toBe('cyan');
    expect(tone(cursorOf('#textarea'))).toBe('cyan');
  });

  it('禁用态一律为灰色禁用指针（九评 P0-1：文本规则特异性不得盖过禁用规则）', () => {
    mount();
    expect(tone(cursorOf('#btn-disabled'))).toBe('gray');
    expect(tone(cursorOf('#text-disabled'))).toBe('gray');
    expect(tone(cursorOf('#text-aria'))).toBe('gray');
  });

  it('保留原生 fallback 关键字（不隐藏系统指针）', () => {
    mount();
    expect(cursorOf('#link')).toContain('pointer');
    expect(cursorOf('#text-disabled')).toContain('not-allowed');
  });
});
