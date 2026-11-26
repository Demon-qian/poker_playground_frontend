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
| `src/api/` | 数据层：统一请求封装（`http.ts`）+ 各游戏类型化 API；**唯一允许发网络请求的地方** | 已建（http + blackjack；auth 待建） |
| `src/games/blackjack/` | 21 点：`hooks/` 游戏状态机（调用 api、管理回合状态）+ `components/` 界面 | hooks 已建（含单测，支持 reset / 结构化错误 / 卸载中止），界面待建 |
| `src/games/running-fast/` | 跑得快界面 | 待建 |
| `src/components/cards/` | 扑克牌公共组件：自有 `PlayingCard`（props: `rank`/`suit`）薄封装，内部转调 deck-suit | 待建（第三阶段） |

**分层依赖方向**：`components → games/*/hooks → api/`，组件不直接发请求，hooks 不写规则判定逻辑。

## 技术选型决策（2026-11-25 定稿）

1. **路由：react-router v7（library 模式）**。只用 `BrowserRouter` + 路由表（集中定义），不引入 loader/framework 概念；页面为大厅 / 两游戏 / 历史与统计 / 登录注册。静态托管如无 rewrites 兜底可改 `HashRouter`（路由表不变）
2. **登录态：游客自动注册（前端单边实现，零后端改动）**
   - 首次访问：前端生成 `guest_<uuid>` 用户名 + 随机密码 → 调既有 `/api/auth/register` → 自动登录
   - **凭据（不只是 token）持久化到 localStorage**：JWT 7 天过期后用存下的凭据静默重登，保证账号与统计数据连续
   - 启动流程：有凭据 → 静默登录 → 401（账号异常）才重新注册新游客
   - 保留手动注册/登录入口（绑定正式账号）；切换正式账号后游客战绩不合并（不同 player_id），首期接受
   - 已知代价：localStorage 被清 → 游客账号永久丢失（战绩成孤儿数据），首期可接受
3. **牌面渲染：deck-suit 试用 + 薄封装**。`src/components/cards/` 内自有 `PlayingCard` 接收 `rank`/`suit`，内部转调库组件；后端契约类型不泄漏到 UI，样式全站一处调整，将来换库（或回退纯 CSS ♠♥♦♣ 方案）只改封装层
4. **测试：Vitest 优先单测 hooks 与工具函数**（与后端测试栈一致，mock `src/api/`），组件交互靠狗粮；`vi.fn()` 而非 `jest.fn()`。**补充（2026-11-26 微调）**：页面接入后，对关键流程（游客首访注册、登录-开局-结算链路）补少量组件级测试，仍以单测为主、不追求覆盖率指标
5. **状态管理：不引入状态库**。会话式游戏 + 登录态用 `useState/useReducer` + Context 足够，遵循项目最小可玩原则

## 基础设施现状（已装 / 待装）

- **已装**：Vite + React 19 + TypeScript；Tailwind CSS v4（`@tailwindcss/vite` 插件，入口 `src/index.css`）；oxlint（`npm run lint`）；Vitest + jsdom + @testing-library/react（`npm run test`，只测 hooks/工具，mock `src/api/`）
- **待装**：react-router v7（选型已定稿，接入在第二阶段）；deck-suit 牌面封装（第三阶段）
- `useBlackjackGame` 已有单测覆盖：开局成功/失败（错误保留 `ApiError.status`）、对局中/终局后重开保护、`reset` 重开一局、操作成功/失败、终局 settled 派生、busy 重入保护、卸载中止
- `src/api/` 另有 `http.test.ts` 覆盖 URL 拼接 / Content-Type 条件 / Authorization 注入 / 错误结构化 / 非 JSON 校验 / 网络异常包装
- 首页为游戏大厅占位页；`useBlackjackGame` 尚未接入页面（页面接入与目录分层重构为下一提交）
- 独立 Git 仓库已初始化（`main` 分支，仓库级身份配置）

## 认证收口约定（待 AuthContext 落地）

- `setAccessToken`（`src/api/http.ts`）当前即为**联调注入点**：认证模块落地前可用它手动注入 token 做真实开局联调
- AuthContext + `api/auth.ts` 落地后：token 注入、localStorage 凭据持久化、401 静默重登重试**统一收口在 api/ 层**，禁止散落到游戏 hook；游戏 hook 的 `error.status` 仅用于展示与判断（401 → 触发重登流程）
- **401 处理链路（顺序固定，api 层实现）**：捕获 401 → 用 localStorage 凭据静默重登 → 重试原请求一次 → 仍 401（凭据也失效）→ 重新注册新游客 → 重试原请求 → 再失败才向上抛错提示。同一请求最多重试两次，防止重登-失败循环

## 分层演进方向（下一提交落地）

目标结构（依赖单向 `pages → games/*/hooks → api`，components 只收 props）：

```text
src/
  app/        # App.tsx、router、providers（AuthProvider）
  pages/      # LobbyPage / BlackjackPage / 路由页
  components/ # 纯展示：cards/PlayingCard、ui/*
  games/      # hooks/ + components/（沿用现目录）
  api/        # 传输层：config.ts、http.ts、auth.ts、blackjack.ts
  shared/     # config、constants、utils
```

- 引入 `@/*` 别名（tsconfig.app.json paths + vite.config.ts resolve.alias）消除 `../../../` 深层相对导入
- api 边界做 DTO→视图模型映射（显式控制「庄家暗牌」等展示语义），后端契约类型不泄漏到 UI
- 每目录一个 `index.ts` 定义公开面，禁止跨目录深引用
- **config 归属约定**：`API_BASE_URL` 等传输配置留在 `api/config.ts`（当前仅 api 层消费）；将来出现页面/组件也要用的展示常量时再放 `shared/`，避免提前建空目录

## 职责边界

- 前端只负责界面、选牌交互、动画与状态展示，**不负责游戏规则判定，不直接访问数据库**
- 所有操作的合法性以后端校验为准

## 相关文档

- 前端阶段计划：[plans/](../plans/)
- 后端仓库：`../backend`
- **游戏规则细则：见 backend 仓库 `docs/rules.md`（单一事实源，本仓库不复制）**
- API 契约：见 backend 仓库 `docs/api.md`
