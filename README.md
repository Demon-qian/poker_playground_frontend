# Poker Playground 前端

基于 Vite + React 19 + Tailwind CSS v4 的扑克游戏集合前端。首期实现 21 点和跑得快的游戏界面。

- 路由：react-router v7（library 模式）——选型已定稿，接入在第二阶段
- 牌面：deck-suit（经 `src/components/cards/` 薄封装使用）——第三阶段接入
- 登录态：游客自动注册（前端单边实现，详见 `docs/architecture.md` 技术选型决策）
- 测试：Vitest（只测 hooks 与工具函数，mock `src/api/`）

## 文档索引

| 文档 | 内容 |
|---|---|
| [docs/architecture.md](docs/architecture.md) | 前端结构与职责边界 |
| [plans/](plans/) | 阶段计划 |

> 游戏规则细则与 API 契约见 **backend 仓库**（`docs/rules.md`、`docs/api.md`），本仓库不复制内容，后端为权威方。

## 快速开始

```bash
npm install
npm run dev   # http://localhost:5173
```

后端 API 地址通过 `.env` 的 `VITE_API_BASE_URL` 配置（默认 `http://localhost:3000/api`）。

## 常用命令

```bash
npm run build     # 类型检查 + 构建
npm run lint      # oxlint 静态检查
npm run test      # Vitest（只测 hooks 与工具函数）
npm run preview   # 预览构建产物
```

## 职责边界

- 只负责界面、选牌交互、动画与状态展示
- 不负责游戏规则判定，不直接访问数据库，合法性以后端校验为准

## AI 协作约定

见 [AGENTS.md](AGENTS.md)。
