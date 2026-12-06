# ESLint 规则基线与演进路线（前端差异版）

> 创建时间：2026-12-06；同日第三轮修订。**通用治理原则、三层结构、豁免清单、
> 第一/二/三档内容以 backend 仓库 `docs/lint-rules.md` 为权威版**，本文件只记录前端差异，
> 避免两份文档漂移。改规则同样先改本文件，再改 `eslint.config.mjs`。

## 1. 前端差异清单

| 项 | 前端口径 | 说明 |
|---|---|---|
| React 专属规则 | `react-hooks/rules-of-hooks` error / `react-hooks/exhaustive-deps` warn（`--max-warnings 0` 下实际强制）/ `react-refresh/only-export-components` warn | 来自 `eslint-plugin-react-hooks` / `eslint-plugin-react-refresh` |
| `no-misused-promises` | `['error', { checksVoidReturn: { attributes: false } }]` | **与后端不同**：JSX 事件属性处的 async 回调合法（后端无 JSX，已收紧为全开） |
| `no-console` | `['error', { allow: ['info', 'warn', 'error'] }]` | 与后端口径一致 |
| 测试 override | `files: ['**/*.test.{ts,tsx}', 'src/test/**']` 块（globals + 五条类型安全规则关闭） | `vi.fn()` 等 mock 链路天然 any，src 全程严格 |

其余规则、豁免理由、验收流程均与 backend 权威版一致。

## 2. 已落地记录

- 第一档（2026-12-06）：`no-var` / `prefer-const` / `eqeqeq` / `no-console` / `only-throw-error` / `no-misused-promises`，存量零违规。
- 第二档（2026-12-06）：`no-unnecessary-condition`，6 处修复（降级映射声明改 `Partial`、`isAuthSession` 判空等价化简、`AuthProvider` disposed 改对象包装），行为不变。
- 第三档（2026-12-06）：五条 `no-unsafe-*` **一批落地**（与后端分批不同，理由：摸底 src 仅 2 个文件 4 处违规且同源——`import.meta.env` 索引签名为 any；`api/config.ts` 显式收窄后 `http.ts` 同源违规一并清零；4 处 test 违规由现有 override 块新增 rules 段放宽）。
- 前端验收口径：`npm run lint` + `npm test` + `npm run build` + `format:check` 全绿（无 e2e）。
