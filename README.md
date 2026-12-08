# Poker Playground 前端

基于 Vite + React 19 + Tailwind CSS v4 的扑克游戏集合前端。首期实现 21 点和跑得快的游戏界面。

- 路由：react-router v7（library 模式）——已接入（2026-11-26）
- 牌面：`src/components/cards/PlayingCard` 纯 CSS 薄封装——已接入（第三阶段；deck-suit 因 React 19 peer 冲突弃用，详见 `docs/architecture.md` 决策 3）
- 登录态：游客自动注册——已实现（首次访问自动获得游客身份，详见 `docs/architecture.md` 技术选型决策）
- 页面（第六阶段全站视觉升级后）：游戏大厅（三栏布局 + 两款主题卡片 + 最近记录/胜率）/ 21 点（翡翠绿牌桌 + HUD 操作栏）/ 跑得快（三座位牌桌 + 行动高亮 + 玩家座位条）/ 历史与统计（数据中心：统计卡进度条 + 走势结果条）/ 登录注册（品牌化左右分栏）
- 视觉体系（第八阶段，2026-12-07）：底色压暗 + 青/品红双霓虹 + 双层发光 token、glass-on-void 面板（`.glow-panel` + HUD 角标）、切角发光 CTA（`.cta-chamfer` + `.cta-wrap`）、等宽科技标签（`.tech-label`）、lucide-react 图标、framer-motion 入场动效（reduced-motion 降级）——详见 `docs/architecture.md`「视觉体系演进」与 `plans/第八阶段-全站视觉再升级.md`
- 光标氛围层（第九阶段，2026-12-07）：光标光晕跟随（`.cursor-halo`）+ 面板聚光（`--spot-x/--spot-y` 伪元素高光），不隐藏系统指针、仅指针设备启用、reduced-motion 降级——见 `plans/第九阶段-光标光晕与面板聚光.md`
- 霓虹指针（第十阶段，2026-12-08）：原生指针换皮（内联 SVG data URI，青 = 默认 / 品红 = 可点击，零依赖零 JS，Safari 自动回落系统指针）——见 `plans/第十阶段-霓虹指针.md`
- 牌面与牌桌（第十一阶段，2026-12-08）：白底牌面 + 双层霓虹边框/电路暗纹/叠放角标、牌背龙环徽记、21 点龙环 / 跑得快凤翼的低透明单色 mask 水印（克制档，不遮牌）——见 `plans/第十一阶段-霓虹牌面与牌桌线稿.md`
- 数据边界：api 层 DTO→视图模型映射（`toBlackjackView`），后端契约类型不出 api 层
- 测试：Vitest（单测 hooks/工具/401 链路/映射纯函数 + 21 点组件测试 4 例 + 跑得快组件测试 5 例 + 历史分页 hook 与映射单测，api 网络函数 mock）

## 文档索引

| 文档 | 内容 |
|---|---|
| [docs/architecture.md](docs/architecture.md) | 前端结构与职责边界 |
| [docs/lint-rules.md](docs/lint-rules.md) | ESLint 规则基线与演进路线（规则治理单一事实源） |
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
npm run lint      # ESLint 静态检查（typescript-eslint 类型感知，--max-warnings 0 强制零警告）
npm run lint:fix  # ESLint 自动修复
npm run format    # Prettier 格式化（src/**/*.{ts,tsx,css} + index.html）
npm run format:check # Prettier 风格检查
npm run test      # Vitest（单测 hooks/工具/api 层 + 少量组件级 UI 分支测试）
npm run check:contract # 契约联动：跑 backend 的 lint + test（需同级目录且已装依赖）
npm run preview   # 预览构建产物
```

## CI

GitHub Actions（`.github/workflows/ci.yml`）：push main / 目标为 main 的 PR 触发，Node 24，
依次跑 `npm ci → lint（--max-warnings 0）→ format:check → 单测 → build`。本地提交前建议跑
`npm run lint && npm test && npm run build`。涉及前后端契约（牌型 kind 文案映射等）的改动，
跑 `npm run check:contract`（本地脚本，一键执行 backend lint + test；两仓库 CI 目前互不联动，
自动触发需对侧 PAT，已在 ci.yml 注释预埋）。

## 职责边界

- 只负责界面、选牌交互、动画与状态展示
- 不负责游戏规则判定，不直接访问数据库，合法性以后端校验为准

## AI 协作约定

见 [AGENTS.md](AGENTS.md)。
