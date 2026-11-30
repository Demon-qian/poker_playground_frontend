# 第六阶段 · 第一轮交付（2026-11-30）

> 范围：计划收口 + 全局设计系统 + 全局壳 + 大厅三栏。**未进入第二、三轮**（牌桌 / 登录 / 历史页视觉未动）。
> 停在暂停点：等待用户确认首页视觉方向后再继续第二轮。

## 首页截图（1440×900）

- `frontend/docs/phase6-round1-lobby-1440x900.png`

## 改动文件清单

| 文件 | 改动 |
|---|---|
| `plans/第六阶段-全站UI视觉升级.md` | 计划收口：区块→数据源清单、业务保护选择器清单、趋势图降级为「最近 N 局结果条 + 分游戏统计卡片」（不循环拉全部分页、不展示连胜） |
| `src/index.css` | 设计系统：Tailwind v4 `@theme` 语义 token（背景 / 面板 / 桌面绿 / 科技青紫 / 状态色 / 文字 / 圆角 / 动效时长）、`--breakpoint-3xl: 1440px`、字体完整回退链（无 CDN 字体）、全局 `focus-visible` 焦点环、`prefers-reduced-motion` 全局降级、`arena-grid-bg` 网格背景工具类 |
| `src/app/router.tsx` | 全局壳重构：侧边导航（≥1024 常驻，仅收录真实页面：首页 / 21 点 / 跑得快 / 历史战绩）+ 顶条（窄屏水平导航回退 + 用户头像 / 昵称 / 游客徽章 / 登录入口） |
| `src/pages/LobbyPage.tsx` | 三栏改造：Banner（网格 + 光晕）、`auth-status` 保留、两款主题卡片（21 点翡翠绿+科技青 / 跑得快橙红+霓虹红）、最近游戏记录（`GET /api/game-records` limit 5，真实数据空态提示）、右栏个人信息 + 胜率一览（`GET /api/stats`，≥1440 显示 / 1280–1439 收起）；结果徽标加 ✓/✕/＝ 符号（非颜色单一通道） |
| `src/pages/LobbyPage.test.tsx` | 补 `game-records` / `stats` 数据源 mock（原语义断言不变），新增「只渲染两款游戏卡片、无伪造入口」断言 |
| `docs/phase6-round-1.md` | 本交付文档 |

## 区块 → 数据源（第一轮落地情况）

- 个人信息 / 头像 / 昵称 / 身份 → `useAuth` ✅
- 登录 / 游客入口 → `useAuth` 状态 + `/login` ✅
- 最近游戏记录 → `GET /api/game-records` ✅（空态：「暂无对局记录…」）
- 分游戏胜率 → `GET /api/stats` ✅（空态：「暂无对局数据」）
- 后端连接状态 → `GET /api/health` ✅（`health-status` 保留）
- 在线玩家数量 / 在线好友 / 排行榜 / 公告 / 消息入口 / 在线状态 / 推荐入口 / 设置 → **全部删除**，无伪造数据、无不可点击假入口

## 验证结果

- `npm run lint`：0 warning / 0 error
- `npm test`：90 例 / 14 文件全绿（呈现断言仅 LobbyPage 微调，业务语义断言全部保留）
- `npm run build`：成功（302.77 kB JS + 34.68 kB CSS）
- 业务选择器：`auth-status` / `health-status` / `game-cards` 及文案语义全部保留；登录页本轮未动（第三轮）

## 已知边界

- 其他页面（牌桌 / 登录 / 历史）本轮未动，仍为旧 emerald 视觉——按轮次在第二 / 三轮统一改造
- 全局壳背景已切到 `arena-bg`，旧页面内部 emerald 元素在新底色上正常可读，无布局错乱
