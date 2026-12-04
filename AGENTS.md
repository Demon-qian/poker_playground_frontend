# AGENTS.md — Poker Playground 前端

## 项目约定

- 本仓库是 poker_playground 的前端，后端在 `../backend`（独立仓库，规则判定权威方）。
- 文档即上下文：**修改功能时同步更新** `docs/architecture.md` 和 `plans/` 中对应条目，支持新会话恢复上下文。
- 游戏规则细则见 backend 仓库 `docs/rules.md`（单一事实源），本仓库不得复制或自行定义规则逻辑。
- 未经确认不得擅自更改技术栈。
- AI 任务应明确可修改范围和交付目标。
- `.env` 禁止提交，模板见 `.env.example`。

## 技术要点

- Vite + React 19 + TypeScript + Tailwind CSS v4（通过 `@tailwindcss/vite` 插件接入，样式入口 `src/index.css`）。
- Lint 使用 ESLint + typescript-eslint（类型感知，flat config `eslint.config.mjs`；`npm run lint`），构建为 `tsc -b && vite build`，测试 Vitest（`vi.fn()` 而非 `jest.fn()`；单测 hooks/工具/api 层 + 少量组件级 UI 分支测试，跨层链路靠 api 层 stub fetch 单测与狗粮）。
- 环境变量必须以 `VITE_` 前缀声明才会暴露给客户端代码。
- 路由用 react-router v7 **library 模式**（`BrowserRouter` + 集中路由表），不用 loader/framework 概念。
- 牌面组件统一走 `src/components/cards/` 薄封装（纯 CSS 实现；deck-suit 因 React 19 peer 冲突已弃用，见 `docs/architecture.md` 决策 3），其他代码不得直接 import 牌面库；后端契约类型不得泄漏到 UI（api 层经 `toBlackjackView` 等映射为视图模型）。
- 状态管理不引入状态库：`useState`/`useReducer` + Context；登录态方案见 `docs/architecture.md` 技术选型决策（游客自动注册，localStorage 凭据）。

## 验收要求

1. `npm run lint` 通过。
2. `npm run build`（含类型检查）通过。
3. 界面响应式适配，交互可用。
