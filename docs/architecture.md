# 前端架构与结构说明

> 记录前端现状，随开发过程持续更新。

## 总体架构

```text
backend (NestJS)   ← 独立仓库，规则判定的权威方
   ▲
   │  REST API（/api 前缀，地址见 .env 的 VITE_API_BASE_URL）
   │
frontend (Vite + React 19 + Tailwind CSS v4)   ← 本仓库
```

## 目录结构

| 目录 | 职责 | 状态 |
|---|---|---|
| `src/components/cards/` | 扑克牌公共组件 | 待建 |
| `src/games/blackjack/` | 21 点界面 | 待建 |
| `src/games/running-fast/` | 跑得快界面 | 待建 |

## 基础设施现状

- Vite + React 19 + TypeScript
- Tailwind CSS v4（通过 `@tailwindcss/vite` 插件接入，入口在 `src/index.css`）
- Lint 使用 oxlint（`npm run lint`）
- 首页为游戏大厅占位页
- 独立 Git 仓库已初始化（`main` 分支，仓库级身份配置）

## 职责边界

- 前端只负责界面、选牌交互、动画与状态展示，**不负责游戏规则判定，不直接访问数据库**
- 所有操作的合法性以后端校验为准

## 相关文档

- 前端阶段计划：[plans/](../plans/)
- 后端仓库：`../backend`
- **游戏规则细则：见 backend 仓库 `docs/rules.md`（单一事实源，本仓库不复制）**
- API 契约：见 backend 仓库 `docs/api.md`
