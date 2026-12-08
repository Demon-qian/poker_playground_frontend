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
| `src/app/` | 应用壳：`App.tsx`、集中路由表（`router.tsx`）、`AuthProvider`/`useAuth`（登录态） | 已建（2026-11-26） |
| `src/pages/` | 路由页：大厅 / 21 点 / 跑得快 / 历史与统计 / 登录注册 | 已建（四页均为成品界面） |
| `src/api/` | 数据层：`config.ts` + `http.ts`（统一请求 + 401 链路收口）+ `auth.ts`（认证/游客/恢复）+ `health.ts` + `blackjack.ts` + `running-fast.ts` + `game-records.ts`（游标分页历史）+ `stats.ts`（统计）；**唯一允许发网络请求的地方** | 已建 |
| `src/features/history/` | 历史记录分页状态机：`useGameHistory`（游标累积 / 筛选切换代次作废 / 飞行锁）——横切功能不放 `games/` | 已建（第五阶段，2026-11-29） |
| `src/games/blackjack/` | 21 点：`hooks/` 游戏状态机（消费 `BlackjackView` 视图模型）+ `components/`（HandArea / ScoreBadge / ActionBar / ResultBanner） | 已建（含单测，第三阶段界面成型） |
| `src/games/running-fast/` | 跑得快：`hooks/` 游戏状态机（照搬 blackjack 防护模式）+ `components/`（BotSeats / TableArea / PlayerHandArea / RunningFastResultBanner）+ `utils/`（`cardKey`，2026-12-02 独立成文件满足 Fast refresh 单组件导出约束） | 已建（第四阶段，2026-11-29 成品 + 单测） |
| `src/components/cards/` | 扑克牌公共组件：自有 `PlayingCard` 薄封装，纯 CSS 渲染（见决策 3 变更）；牌面基础字面量类型收口在 `types.ts`（全站唯一出处，2026-11-29） | 已建（第三阶段，2026-11-29 类型收口整改） |

**分层依赖方向**：`pages → games/*/hooks → api/`，组件不直接发请求，hooks 不写规则判定逻辑。

## 技术选型决策（2026-11-25 定稿）

1. **路由：react-router v7（library 模式）**。只用 `BrowserRouter` + 路由表（集中定义），不引入 loader/framework 概念；页面为大厅 / 两游戏 / 历史与统计 / 登录注册。静态托管如无 rewrites 兜底可改 `HashRouter`（路由表不变）
2. **登录态：游客自动注册（前端单边实现，零后端改动）**
   - 首次访问：前端生成 `guest_<uuid>` 用户名 + 随机密码 → 调既有 `/api/auth/register` → 自动登录
   - **凭据（不只是 token）持久化到 localStorage**：JWT 7 天过期后用存下的凭据静默重登，保证账号与统计数据连续
   - 启动流程：有凭据 → 静默登录 → 401（账号异常）才重新注册新游客
   - 保留手动注册/登录入口（绑定正式账号）；切换正式账号后游客战绩不合并（不同 player_id），首期接受
   - 已知代价：localStorage 被清 → 游客账号永久丢失（战绩成孤儿数据），首期可接受
   - 已知代价（2026-11-26 补）：localStorage 明文保存游客密码，XSS 下凭据泄露——无 refresh token 机制下的权衡，首期接受；多标签页同时开关会互相覆盖凭据/token，首期按「单 tab 主导、最后写入者胜」处理，不做 storage 事件同步
3. **牌面渲染：薄封装（2026-11-27 落地为纯 CSS 回退方案）**。`src/components/cards/PlayingCard` 接收 `rank`/`suit`（+`faceDown` 牌背），花色符号/红黑映射收口在封装层；后端契约类型不泄漏到 UI，样式全站一处调整。**变更记录**：原决策为 deck-suit 试用，因 deck-suit@0.1.9 peer 依赖 react@^18 与项目 React 19.3 冲突，经确认不强制混装，改用预留的纯 CSS 方案；将来换库只改封装层，调用方 props 不变。**类型收口整改（2026-11-29）**：基础字面量类型（`CardRank`/`CardSuit`/`PlayingCardModel`）移至 `components/cards/types.ts` 单一出处，`api/blackjack.ts` 以别名引用（`BlackjackRank` 等），UI 组件（HandArea 等）直接消费 `PlayingCardModel` 而不再 import 契约类型；`PlayingCard` props 收紧为可辨识联合（明牌必须 `rank`/`suit`，`faceDown` 时二者可选），空串占位写法已移除。**边界口径**：`ResultBanner` 消费的 `BlackjackView` 是专为 UI 设计的视图模型（api 层唯一对 UI 开放的类型），不算契约泄漏
4. **测试：Vitest 优先单测 hooks 与工具函数**（与后端测试栈一致，mock `src/api/`），组件交互靠狗粮；`vi.fn()` 而非 `jest.fn()`。**补充（2026-11-26 微调，三轮评审修正）**：页面接入后的组件级测试只覆盖 **UI 分支展示**（游客首访注册、登录错误提示）；「登录-开局-结算」跨层链路由 api 层 stub fetch 单测 + 真实狗粮覆盖，mock 掉 api 层的组件测试无法验证该链路，不做过早声称
5. **状态管理：不引入状态库**。会话式游戏 + 登录态用 `useState/useReducer` + Context 足够，遵循项目最小可玩原则

## 视觉体系演进（第八阶段，2026-12-07）

参考调研（ChromaBrew / designmd / Grokipedia / stylekit 等）交叉验证后的落地决策：

1. **底色与霓虹纪律**：底色压暗趋近纯黑（`arena-bg #05070f`），新增次霓虹 `--color-tech-magenta`；
   **霓虹色只用于边框 / 主操作 / 状态，正文一律近白**（`text-main` / `text-sub` 中性灰）。
2. **发光层级**：双层 shadow token（`--shadow-glow-cyan` / `--shadow-glow-magenta`：`0 0 8px` + `0 0 24px`），
   卡片 / 头像 / 进度条统一引用，不再散写。
3. **glass-on-void 面板**：`.glow-panel`（半透明玻璃 + 1px 霓虹边 + 顶光 + 外发光 + HUD 角标），
   复用 `.poker-table::before` 括号技术；大厅 / 历史 / 登录面板统一采用。
4. **混合切角**：面板保持圆角体系（不破第七阶段成果与视觉契约测试），**仅 CTA 按钮与徽标切角**
   （`.cta-chamfer`）；因 `clip-path` 会裁掉自身 `box-shadow`，发光放在外层 `.cta-wrap` 的 `filter: drop-shadow`。
5. **等宽科技标签**：新增 `--font-mono` + `.tech-label`（11px 大写 + 0.14em 字距），用于数据 / 状态 / 编号。
6. **动效**：framer-motion，spring(stiffness 120, damping 20)，**只动 transform / opacity**；
   页面入场统一在 `Shell`（按 `pathname` 换 key），`MotionConfig reducedMotion="user"` 遵循系统偏好；
   列表 stagger 50-80ms。既有 CSS keyframes（发牌 / 座位脉冲）保留。
7. **新增依赖**：`lucide-react`（图标，禁 emoji）、`framer-motion`。
8. **硬约束**：视觉契约测试（`visual-contract.test.ts`）断言不破；三个 testid 与文案语义不变；
   颜色一律 token / `color-mix`；页面不引入 CDN 字体。
9. **光标氛围层（第九阶段，2026-12-07）**：只做 **B 光标光晕跟随 + E 面板聚光**，**不隐藏系统指针**
   （不做自定义光标环 / 磁吸 / 拖尾粒子——影响精准点击与选牌）。
   - `.cursor-halo`（fixed 光晕）+ `CursorFx` 单一 `mousemove` 监听 + rAF 写 `translate3d` 与面板
     `--spot-x/--spot-y`（伪元素径向高光，hover 淡入，避免整卡重绘）
   - 门禁：仅 `(hover: hover) and (pointer: fine)`；`prefers-reduced-motion` 下 CSS 隐藏 + JS 不挂监听；
     `matchMedia` 缺失（jsdom / 老环境）不启用
   - 只动 transform / opacity；`pointer-events: none` + `aria-hidden`（不拦截事件、不进无障碍树）
   - 牌桌 `.poker-table` 不加聚光（已有自带发光，避免影响牌面可读性）
10. **霓虹指针（第十阶段，2026-12-07）**：原生指针**换皮**（`cursor: url()` 内联 SVG data URI，
    零依赖零 JS），**不隐藏系统指针**、不做光标环 / 磁吸 / 拖尾（第九阶段决策仍有效，仅反转「换皮」一项，
    见 `plans/第十阶段-霓虹指针.md` §1）。
    - 4 个指针变量：`--cursor-arrow`（青）/ `--cursor-pointer`（品红）/ `--cursor-text`（青 I 形）/
      `--cursor-not-allowed`（灰），**颜色编码语义：青 = 默认，品红 = 可点击**
    - 32×32 + 精确热点；发光用「宽描边低透明 + 细描边实色」双层描边（不用 SVG filter）
    - **颜色是 token 快照**（data URI 内 SVG 读不到 CSS 变量）：改 `--color-tech-cyan` 等 token
      必须同步指针变量；契约测试从 token 定义提取值做**联动校验**
    - **层叠陷阱已修**（2026-12-08）：文本规则须排除禁用态，否则 `input:disabled`（0,1,1）输给
      文本规则（0,4,1），禁用输入框会显示 I 形；行为由 `cursor-cascade.test.ts`（jsdom 注入真实
      index.css 实算 cursor）守护
    - 保留原生 fallback 关键字（`auto` / `pointer` / `text` / `not-allowed`）；
      Safari 不支持 SVG 指针 → 声明失效自动回落系统指针
    - 静态图片无动效 → 不受 `prefers-reduced-motion` 影响
11. **霓虹牌面与牌桌线稿（第十一阶段，2026-12-08）**：参考 Cyber Joker 牌面 / 霓虹龙 / 霓虹凤凰，
    **增量优化、不反转白底可读性决策**：
    - 牌面：白底 + `card-neon-frame` 双层发光边框 + `card-face-circuit` 低透明电路暗纹 +
      角标「点数/花色」叠放（**两角均正立、绝对定位**：初版右下 180° 旋转印刷惯例在屏幕上
      被误读为渲染故障且小尺寸下被牌边裁切，2026-12-08 收口）；`text-red-700` 对比度口径不变
    - 牌背：`NeonCrest` 抽象龙环徽记（`currentColor` + token 类，不写死 rgba）
    - 牌桌：`.table-dragon` / `.table-phoenix` 用 `::after` + **单色 SVG mask 线稿**（mask 内只有
      黑色描边，颜色由 token 渐变提供，避免指针阶段的「快照副本」问题）；`opacity: 0.08` 克制档，
      `pointer-events: none`；**`isolation: isolate` + `::after z-index:-1`** 创建隔离层叠上下文，
      负 z 伪元素绘制于背景之上、普通内容之下，不改写子元素的 `position`（十评 P0-1 收口）
    - `.card-neon-frame` 与 `card-holo-glow` 同时命中时用 `.card-holo-glow.card-neon-frame`
      （特异性 0,2,0）取胜，不依赖声明顺序（十评 P2-7）
    - 顺带清理 5 处遗留 `emerald` 硬编码为语义 token

## 基础设施现状（已装 / 待装）

- **已装**：Vite + React 19 + TypeScript（6.0，与后端一致）；Tailwind CSS v4（`@tailwindcss/vite` 插件，入口 `src/index.css`）；ESLint + typescript-eslint 类型感知 + react-hooks/react-refresh 插件（`npm run lint`）；Vitest + jsdom + @testing-library/react（`npm run test`）；react-router v7（library 模式，已接入）；`@/*` 别名（tsconfig paths + vite resolve.alias）；认证模块（`api/auth.ts` + `AuthProvider`，游客自动注册 / 静默重登 / 401 链路已实现）；牌面薄封装（`components/cards/PlayingCard`，纯 CSS，无外部牌面库依赖）
- **待装**：`@testing-library/user-event`（组件测试需要交互时评估）；~~deck-suit~~（已回退纯 CSS，见决策 3）
- 单测覆盖（106 例 / 17 文件，2026-12-02 评审收口后实测全绿；含视觉契约测试 2 例）：401 链路七用例（auth 跳过 / 无凭据注册 / 静默重登 / guest-only 重注册 / single-flight / 重登+重注册双失败即终止 / **重登成功但重试仍 401 → phase 2 → 重试上限 = 原请求 + 2 次全链路**）、bootstrap 并发幂等、http 工具、`useBlackjackGame` 全分支（含 404 清态、卸载→重挂载竞态回归）、21 点关键流程组件测试 4 例（暗牌语义 / 终局翻牌与结算 / busy 禁用 / 404 恢复链路，走**真实** `toBlackjackView`，`api` 网络函数 mock）、游客首访注册与登录错误展示（组件级 UI 分支）、`toBlackjackView` 映射纯函数 7 例（暗牌语义 / 终局字段暴露 / 违约降级 / 终局 result 缺失保留 null）、`toRunningFastView` 映射 7 例（kind→文案收口 / result 白名单 / revealedHands 归一化 / freeTurn 透传）、`useRunningFastGame` 12 例（开局 / play / pass / 终局忽略 / busy 重入 / 卸载中止 / 竞态 / 400 保留状态 / 404 清态，防护模式与 blackjack hook 完全一致）、跑得快关键流程组件测试 5 例（自由权禁过牌 / 400 保留选牌 / 404 重开 / 终局揭示与再来一局 / 上轮桌面标注，走**真实** `toRunningFastView`）、历史记录映射 5 例（game_type→文案 / result 白名单与脏值归一 / 时间格式 / 时长与非法时间占位）、`useGameHistory` 10 例（首屏 / 加载更多累积 / 游标耗尽 / 筛选切换重置 / **切换并发防护含迟到 settle 不破坏锁** / **追加进行中切筛选 loadingMore 复位** / **追加失败按游标重试保留列表** / 首屏失败重试 / 卸载中止）、统计归一与映射 5 例（**带 game_type 单对象归一为数组** / 无参透传 / 百分比与 0 局占位 / 未知类型透传）、历史与统计页组件测试 4 例（统计成功渲染 / 失败重试 / **身份切换统计重拉** / 加载更多失败重试保留列表）
- **StrictMode / 竞态注意（2026-11-27 缺陷修复，2026-11-29 补回归测试）**：副作用清理里置位的「已卸载」ref（如 `disposedRef`）必须在 effect 重跑时复位，否则开发模式双挂载后响应被永久丢弃；卸载→重挂载窗口内旧响应晚到会污染新实例——hook 成功分支已补 `signal.aborted` 检查，并有专门回归用例。单测默认不开 StrictMode，此类问题靠竞态回归用例 + 狗粮双保险
- 首页为游戏大厅（含后端 health 联调展示）；21 点、跑得快与历史统计页均可真实使用（token 注入已由 AuthProvider 接通）
- **历史页约定（2026-11-29 第五阶段，整改轮强化）**：`game_type → 展示名` 映射唯一出处为 `api/game-records.ts` 的 `GAME_LABEL`（stats 映射层复用）；记录 `result` 白名单（win/lose/draw 外归一 unknown 灰徽标）；`useGameHistory` 用**代次化飞行锁**做并发防护——锁随筛选切换/卸载**立即释放并递增代次**（不等被中止的 fetch settle），finally 只释放自己代次的锁、只在 controller 仍是自己时清引用，迟到 settle 的旧请求不会破坏新请求的锁；错误携带失败上下文 `{ cursor, append }`，retry 按上下文重拉（追加失败保留已有列表，首屏失败才清空）；追加进行中切筛选显式复位 `loadingMore`。**统计契约归一**：后端 `GET /stats` 不带 game_type 返回数组、带 game_type 返回单对象（docs/api.md 已写明），前端 `listPlayerStats` 统一归一为数组返回。**狗粮缺陷记录**：StrictMode 双挂载下首屏曾被旧锁挡死（重入锁等被中止请求 settle 才复位），已修复；React 19 + renderHook 测试环境不触发双挂载，该时序无法单测复现，代次化机制由切换并发防护用例覆盖，真实浏览器狗粮验证
- **全站视觉升级（2026-11-30 第六阶段三轮交付，见 `plans/第六阶段-全站UI视觉升级.md` 与 `docs/phase6-round-{1,2,3}.md`）**：语义 token 设计系统（`index.css` `@theme`：arena-bg / panel / table-green / tech-cyan / tech-purple / 状态色 / game-bj-accent / game-rf-accent，页面不散写调色板硬编码）；全局壳（侧边导航 + 顶条，只收录真实页面）；大厅三栏、两款主题牌桌（poker-table / hud-panel / seat-pulse 动画类）、品牌化登录页、数据中心化历史页；结果徽标与走势条符号化（非颜色单一通道）；`focus-visible` 与 `prefers-reduced-motion` 全局降级；四档分辨率（1920/1600/1440/1366）走查无横滚、控制台零错误。**业务红线全程保持**：hook / api / 路由 / 游戏规则零改动，97 例单测全绿
- **lint 整改（2026-12-02，全量 8 warning → 0）**：确立「effect 内不做同步 setState」约定，涉及的既有行为全部保持不变——
  - `useGameHistory`：`fetchPage` 同步段不再标记 loading/error；挂载首拉依赖初始 state（loading=true / error=null），`setFilter` / `loadMore` / `retry` 均为事件回调、回调内自行标记（`fetchPage` 仅在 async 续体与 finally 内落地状态）；三元表达式语句改 if/else；
  - `LobbyPage` `useRecentRecords` / `usePlayerStats`：pending 重置从 effect 移出——身份切换用渲染期条件重置（React 官方「props 变化时重置 state」模式），reload 在事件回调内重置；
  - `HistoryPage` StatsCards：错误清空移入重试按钮回调；
  - `RunningFastPage`：选牌清空由 `useEffect([state])` 改为渲染期条件重置（`state` 引用变化 → `setLastState` + `setSelected`），400 保留选牌语义不变；
  - `PlayerHandArea`：`cardKey` 迁至 `games/running-fast/utils/cardKey.ts`（组件文件只导出组件，Fast refresh 约束），调用方导入路径同步更新。
- **牌桌与扑克牌霓虹化（2026-12-02 第七阶段，见 `plans/第七阶段-牌桌与扑克牌霓虹化.md`）**：`.poker-table` 由翡翠绿绒布桌改为全息数字桌（科技青网格 9%/24px + 深色玻璃底 + 霓虹描边外发光 + `--radius-panel` 圆角 + 四角 HUD 括号伪元素 inset 9px）；`PlayingCard` 牌背换 `panel-2` 底 + 科技青电路斜纹，牌面保留浅色可读底 + 冰蓝渐变 + 青色细边与辉光（红点数 `red-700` 达 WCAG AA，辉光仅居中大花色），红黑花色语义与 aria 不变；**颜色全部经 token/color-mix 推导**——`.card-holo-glow` / `.card-holo-text` / `.card-circuit` 工具类收口，组件不散写 rgba；删除 `--color-table-green` token（大厅 21 点主题卡渐变同步改 `from-panel-2`）。**回归保护**：新增 `components/cards/visual-contract.test.ts` 视觉契约测试（?raw + node:fs 读源码断言，防回退绿桌/硬编码），tsconfig.app types 增补 `"node"`；**红线保持**：hook / api / 逻辑零改动；**工具坑**：drvfs 上 Vite 文件监听失效，改样式后需重启 dev server
- **跑得快 UI 约定（2026-11-29 第四阶段，P1 整改轮补充）**：牌型文案（单张/对子/三张/顺子/炸弹）由 `toRunningFastView` 映射层收口，UI 不自行解释 `kind` 字面量；映射层对终局 `result` 做 win/lose 白名单校验（脏值降级 null → UI 兜底）、`revealedHands` 缺省归一化为空数组（避免 UI 崩溃）。手牌多选交互以 `cardKey`（rank-suit）为选中键，成功动作后清空选牌（2026-12-02 起改为渲染期条件重置：`state` 引用变化即条件 `setSelected`，400 错误不清空，保留选牌供调整）；`freeTurn` 时禁用过牌并提示「自由出牌权：必须出牌，不能过」；`freeTurn` 且桌面有牌时标注「上轮桌面」（不再是压制目标）；终局手牌为 0 显示「手牌已出完」；「再来一局」为 reset + start 直接开新局（与 404 分支一致）。可访问性：手牌按钮 aria-label 带花色名（如「选 黑桃3」）、终局揭示容器 `role="group"`。狗粮已验证：完整对局结算落库（game_record / running_fast_round / player_game_stats）、400 压不起提示且对局可继续、21 点回归正常
- 独立 Git 仓库已初始化（`main` 分支，仓库级身份配置）

## 认证收口约定（已落地，2026-11-26）

- `setAccessToken`（`src/api/http.ts`）：token 注入唯一入口，由 `AuthProvider` 启动流程与手动登录调用
- token 注入、localStorage 凭据持久化（`pp_auth`）、401 处理**统一收口在 api/ 层**（`api/auth.ts` 注册恢复 handler），禁止散落到游戏 hook
- **401 完全由 api 层吸收**：重试耗尽前 401 对上层不可见；耗尽后 api 层通过统一事件/状态（如 `auth:expired`）通知 AuthContext 引导登录，并向上抛最终错误。hook 只消费最终错误做展示，**不得**再触发重登（避免双触发）
- **认证错误类型须携带 status**（继承 `ApiError` 或同构）：保证重试耗尽后的 401 语义能到达 UI 展示层（hook 的 `toGameError` 按 `e.status` 取值，自定义错误若丢失 status 会被映射为 0 / 网络异常）

### 401 处理链路（顺序固定，api 层实现）

主干：捕获 401 → 用 localStorage 凭据静默重登 → 重试原请求一次 → 仍 401 → 重新注册新游客 → 重试原请求 → 再失败走 `auth:expired`。
计数口径：**原请求 + 最多 2 次重试**（重登后 1 次、重注册后 1 次），防止重登-失败循环。

边界条件（实现时逐条落实，单测逐条覆盖）：

1. **auth / health 接口跳过拦截**：`register` / `login` 自身的 401/4xx 不参与本链路（否则递归）；`health` 为公开接口，同样跳过，避免异常响应触发游客注册
2. **仅游客可静默重注册**：重注册只允许当前身份为游客且本地有 guest 凭据时发生；**正式账号** token 失效一律走 `auth:expired` → 登录页，禁止静默切换成游客（会换 player_id、旧战绩失联）
3. **无凭据分支**：本地无凭据（首访 / localStorage 被清）收到 401 → 直接走「注册新游客」入口
4. **并发 single-flight（按 phase 分桶 + 全局串行化）**：同 phase 的并发 401 共享同一个恢复 Promise；跨 phase 恢复串行执行（phase 2 进行中时 phase 1 排队等待其完成后再读最新会话），防止旧凭据重登把新注册会话回滚；重试统一取最新 token
5. **重试实现约束**：在 `apiFetch` 内保存 `path/init` 快照重试（Headers/body 可能已被消费），重试责任不交给调用方；仅对 401 重试；重注册必须生成**新的** `guest_<uuid>`，不得复用旧 username（注册冲突）
6. **会话代次（era）**：每次会话落地（恢复成功 / 手动登录 / 注册）era+1；`auth:expired` 按 era 去重（同一代次只发一次），且任何会话落地后陈旧的 emit 自动失效——防止并发下多个耗尽链路重复通知、或晚到的 401 清掉刚落地的新会话
7. **启动幂等**：`bootstrapAuth` 模块级缓存进行中的 Promise（失败清空）——StrictMode 双调用 / retryBoot 连点共享同一次执行，不会重复注册多个游客账号
8. **测试分层**：401 链路在 api 层用 stub fetch 单测（覆盖 auth 跳过 / single-flight / guest-only 重注册 / phase 2 全链路重试上限 / bootstrap 并发幂等）；组件级只测 UI 分支展示；完整跨层链路靠狗粮联调，mock 掉 api 层的组件测试无法验证该链路

## 分层演进（2026-11-27 已落地 components/cards/ 与 DTO→视图模型映射）

结构现状（依赖单向 `pages → games/*/hooks → api`，components 只收 props）：

```text
src/
  app/        # App.tsx、router、providers（AuthProvider）—— 已落地
  pages/      # LobbyPage / BlackjackPage / RunningFastPage / HistoryPage / LoginPage —— 已落地
  components/ # 纯展示：cards/PlayingCard（纯 CSS 薄封装）—— 已落地（第三阶段）
  games/      # hooks/ + components/（blackjack 与 running-fast 两游戏的界面组件）—— 已落地
  features/   # 横切功能状态机：history/useGameHistory（游标分页）—— 已落地（第五阶段）
  api/        # 传输层：config.ts、http.ts、auth.ts、health.ts、blackjack.ts、running-fast.ts、game-records.ts、stats.ts —— 已落地
  shared/     # constants、utils（不放 API 配置，传输配置只在 api/config.ts）—— 有需求时再建
```

- `@/*` 别名已引入（tsconfig.app.json paths + vite.config.ts / vitest.config.ts resolve.alias），深层相对导入已消除
- **api 边界 DTO→视图模型映射已落地（第三阶段）**：`toBlackjackView` 纯函数显式控制「庄家暗牌」等展示语义（玩家回合庄家区只给明牌 + `dealerHiddenCount` 暗牌计数，`dealerScore`/`result` 仅终局暴露），hook state 与 UI 组件只消费 `BlackjackView`，契约类型（`BlackjackStateView`）不出 api 层。终局脏 DTO（`result` 缺失）映射层保留 null 不编造结果，由 UI 层兜底提示「结算数据异常 + 重新开局」（2026-11-29）
- **404 会话失效约定（2026-11-29 整改）**：游戏 hook 收到 404（后端重启丢局）时清空对局状态回 idle，UI 只保留错误条与「重新开局」入口，旧牌桌不可操作、失效 session 不会被重复请求
- **可访问性（2026-11-29 整改）**：牌面 `role="img"` + `aria-label`（明牌如「黑桃A」、暗牌「暗牌」），角标花色/点数为纯装饰 `aria-hidden`；`ResultBanner` 的 `role="status"` 只包结果文案，按钮移出 live region；`prefers-reduced-motion: reduce` 下关闭发牌动画
- 目录 `index.ts` 公开面：当前规模暂缓引入，避免过度建设；出现跨目录深引用乱象时再启用
- **config 归属约定**：`API_BASE_URL` 等传输配置留在 `api/config.ts`（当前消费者为 api 层与大厅页调试展示）；将来出现纯展示常量需求时再放 `shared/`，避免提前建空目录

## 职责边界

- 前端只负责界面、选牌交互、动画与状态展示，**不负责游戏规则判定，不直接访问数据库**
- 所有操作的合法性以后端校验为准

## 相关文档

- 前端阶段计划：[plans/](../plans/)
- 后端仓库：`../backend`
- **游戏规则细则：见 backend 仓库 `docs/rules.md`（单一事实源，本仓库不复制）**
- API 契约：见 backend 仓库 `docs/api.md`
