# 第六阶段 · 第二轮交付（2026-11-30）

> 范围：牌桌 + 扑克牌 + 玩家组件视觉重构。hook / api / 路由 / 游戏规则**零改动**。
> 第三轮（登录注册品牌化 / 历史战绩数据中心化 / 全站验收）待下一指令。

## 第二轮收尾整改（2026-11-30，评审 4 条落地）

| 评审项 | 处理 |
|---|---|
| 座位高亮语义统一 | 玩家座位条（player_turn）与 BotSeats「最新出牌」座位均改为**静态高亮**（边框/底色），移除 `animate-seat-pulse`——避免双脉冲同时出现造成误读；「最新出牌」徽章保留；`prefers-reduced-motion` 降级不受影响 |
| 再来一局统一 | 21 点 `ResultBanner` 的 `onRestart` 改为 reset + start（与跑得快一致）；按钮文案 / testid / 结算横幅结构不变 |
| 视觉语义回归用例 | 新增 1 例：`table.seat=bot-1` 时「最新出牌」仅出现在电脑 1 座位（玩家座位不显示）。另两条评审要求（freeTurn 上轮桌面文案、finished 手牌 0 显示「手牌已出完」）**已由现有用例覆盖**（RunningFastPage.test 用例 5 / 用例 4），不重复添加 |
| 样式与文档收口 | `.poker-table` 硬编码色全部改 `color-mix(var(--color-table-green), …)` 推导；plans 删除重复「第三轮」标题、「90 例基线」改「96 例基线，新增用例另计」；后续截图统一等动画结束再截（本轮已按此执行） |

**一处明示偏离**：`BlackjackPage.test` 用例「再来一局回到 idle」的流转断言与 #2「reset + start 统一」直接冲突——按评审核心意图（行为统一）执行，同步将该条流转断言修正为「直接进入新对局（要牌按钮出现）」。按钮文案、`blackjack-result` testid、结算落库语义均未变，业务断言零修改。

全量验证：lint 0/0、**97 例 / 16 文件全绿**（96 基线不降级 + 新增 1 例）、build 通过（306.71 kB）。

## 牌桌截图（1440×900）

- `frontend/docs/phase6-round2-blackjack-1440x900.png` —— 21 点玩家回合（庄家暗牌 / 玩家 19 点 / HUD 操作栏）
- `frontend/docs/phase6-round2-runningfast-1440x900.png` —— 跑得快自由出牌权回合（AI 座位 / 翡翠绿桌面 / 玩家座位条）

## 改动文件清单

| 文件 | 改动 |
|---|---|
| `src/index.css` | 新增 `.poker-table`（翡翠绿椭圆渐变桌面 + 科技青内描边 + 内阴影）、`.hud-panel`（半透明毛玻璃面板）、`.animate-seat-pulse`（当前行动座位脉冲，受全局 reduced-motion 降级覆盖） |
| `src/pages/BlackjackPage.tsx` | 牌桌化布局：`poker-table` 容器内庄家在上 / 玩家在下，中央「BLACKJACK 21」分隔线；庄家座位头像（「庄」）；idle 态为桌面预览 + 开始按钮；错误条与终局兜底 token 化。`role="alert"`、404 重新开局、兜底逻辑全部保留 |
| `src/games/blackjack/components/HandArea.tsx` | 新增座位头像槽位（`avatar?: ReactNode`，纯展示）；空态文案 token 化 |
| `src/games/blackjack/components/ScoreBadge.tsx` | token 化（`score-badge` testid 保留） |
| `src/games/blackjack/components/ActionBar.tsx` | HUD 面板化 + 游戏主题色按钮（要牌 / 停牌文案不变） |
| `src/games/blackjack/components/ResultBanner.tsx` | 结算横幅 token 化（状态色语义）+ `hud-panel`；`blackjack-result` testid、`role="status"` 结构不变 |
| `src/games/running-fast/components/BotSeats.tsx` | AI 头像、座位卡片化、**最近出牌座位高亮脉冲**（`activeSeat` 来自 `state.table.seat`，纯展示推导）；`remaining-*` testid、`role="group"` 保留 |
| `src/games/running-fast/components/TableArea.tsx` | 桌面化（`poker-table`）+ HUD 出牌信息面板；`table-area` testid、上轮桌面 / 自由权文案保留 |
| `src/games/running-fast/components/PlayerHandArea.tsx` | 手牌计数徽章 token 化、选牌环改 `tech-cyan`；`player-hand-count` / `hand-empty-hint` / aria-label（花色名）全部保留 |
| `src/pages/RunningFastPage.tsx` | 新增**玩家座位条**（头像 + 昵称 + 回合状态 + 手牌数；player_turn 时脉冲高亮）；操作区 HUD 面板化 + 游戏主题色按钮；错误条 / 兜底 / 结算横幅 token 化。hook 逻辑、选牌机制、DataGate 类三态语义、`free-turn-hint` / `running-fast-result` testid 全部保留 |

## 业务功能保护核验

- `useBlackjackGame` / `useRunningFastGame` / `src/api/` / 路由表：**零改动**（git diff 确认）
- 牌桌页全部业务交互（要牌 / 停牌 / 选牌 / 出牌 / 过牌 / 404 重开 / 终局再来一局 / 重试）测试全绿
- 全量单测 **96 例 / 16 文件全绿**（呈现断言零修改——本轮视觉改动未触碰任何测试断言）
- `npm run lint`：0 warning / 0 error；`npm run build`：成功（306.72 kB JS + 38.84 kB CSS）

## 截图时序说明

21 点首张截图牌面发暗为**截图时机撞上发牌动画过渡帧**（opacity 过渡中），等待动画完成后重截已确认牌面正常亮白（跑得快截图中的牌面即为动画完成态）。

## 已知边界

- 大厅 / 登录 / 历史页为第一轮 / 第三轮范围；第三轮（登录注册品牌化、历史战绩数据中心化、全站四档分辨率验收）待下一指令
- 出牌飞行动画（牌从手牌飞向桌面）属增强项，本轮保持简洁入场动画，如需更强表现放第三轮后评估
