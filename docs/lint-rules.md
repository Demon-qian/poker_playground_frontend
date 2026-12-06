# ESLint 规则基线与演进路线

> 创建时间：2026-12-06。本文件是前端 lint 规则的**单一事实源**：改规则先改本文档，再改 `eslint.config.mjs`，顺序不能反。
> 游戏规则与 API 契约的权威方在 backend 仓库，本仓库不复制。

## 1. 目的

规范收束：让「代码怎么写」有唯一、可追溯、可演进的依据，支撑长期可持续维护。

## 2. 治理原则

1. **规则来源基于 npm 依赖引用**：所有规则均来自 `package.json` 声明的依赖包（`eslint`、`@eslint/js`、`typescript-eslint`、`eslint-plugin-react-hooks`、`eslint-plugin-react-refresh`），通过 flat config `import` 引用。
   - 不手写 AST 级自定义 rule；
   - 未来新增规则优先选社区成熟插件（`eslint-plugin-*`），作为 devDependencies 安装、lock 文件锁版本；
   - 依赖升级 = `package.json` + `package-lock.json` 变更，可评审、可回滚。
2. **配置即文档的镜像**：`eslint.config.mjs` 中每条覆盖规则必须有注释说明理由，且与本文件一致。
3. **变更流程**：改本文件 → 改配置 → `npm run lint && npm test && npm run build` 全绿 → 单独 commit（不与功能改动混合）。
4. **基线只收紧不放松**：放开任何规则需在本文件记录理由与豁免口径。

## 3. 三层结构（现状）

| 层 | 来源（npm 依赖） | 内容 |
|---|---|---|
| 1 通用正确性 | `@eslint/js` → `js.configs.recommended` | 官方推荐集（~60 条）：`no-debugger`、`no-dupe-keys`、`no-unreachable`、`use-isnan` 等 |
| 2 类型感知 | `typescript-eslint` → `recommendedTypeChecked` | 基于 TS 类型信息的深度检查：`await-thenable`、`no-floating-promises`、`no-misused-promises`、`no-unnecessary-type-assertion` 等 |
| 3 项目覆盖 | 本仓库 `eslint.config.mjs` | 见下两节 |

第 2 层另有 `linterOptions.reportUnusedDisableDirectives: 'error'`（失效的 eslint-disable 注释直接报错）。

React 专属（来自 `eslint-plugin-react-hooks` / `eslint-plugin-react-refresh`）：

| 规则 | 级别 | 说明 |
|---|---|---|
| `react-hooks/rules-of-hooks` | error | Hooks 调用纪律 |
| `react-hooks/exhaustive-deps` | warn | 依赖完整性；`--max-warnings 0` 下 warn 即失败，实际等同强制 |
| `react-refresh/only-export-components` | warn（allowConstantExport） | 快速刷新边界 |

## 4. 豁免规则（保持关闭，含理由）

| 规则 | 理由 |
|---|---|
| `@typescript-eslint/no-explicit-any` off | 与原 oxlint 口径对齐；api 层 DTO 映射边界需要 |
| `@typescript-eslint/require-await` off | 测试中 async mock（`vi.fn().mockResolvedValue`）合法地没有 await |
| `@typescript-eslint/no-unused-vars` | 放宽为 `^_` 前缀豁免 |
| `@typescript-eslint/no-empty-object-type` off | `{}` 作为约束类型在泛型场景有用 |

## 5. 第一档（2026-12-06 开启）

| 规则 | 配置 | 理由 |
|---|---|---|
| `no-var` | error | 杜绝 `var`，统一 `const`/`let` |
| `prefer-const` | error | 不会被重赋值的绑定一律 `const`（auto-fixable） |
| `eqeqeq` | `['error', 'smart']` | 禁 `==`/`!=`（`null == undefined` 等智能豁免） |
| `no-console` | `['error', { allow: ['warn', 'error'] }]` | 浏览器代码禁止裸 `console.log`；排障输出用 warn/error |
| `@typescript-eslint/only-throw-error` | error | 只允许 throw `Error` 子类（`ApiError` 均满足；catch 后重抛 unknown 默认放行） |
| `@typescript-eslint/no-misused-promises` | `['error', { checksVoidReturn: { attributes: false } }]` | Promise 误用作同步值 / void 位置；`attributes: false` 豁免 JSX 事件属性处的 async 回调 |

存量违规：零（开启前扫描确认，无需改代码）。

## 6. 第二档：`no-unnecessary-condition`（✅ 2026-12-06 与第一档同批开启）

- 规则：`@typescript-eslint/no-unnecessary-condition`（error）。
- 价值：揪出恒真/恒假判断、对非可空值判空等「看起来防御、实则死代码」。
- 修复口径（前端 6 处，行为全部保持不变）：
  - **防御性降级映射**（KIND_LABEL / STATUS_LABEL / SUIT_DISPLAY）：声明改 `Partial`，让 `??` 运行时兜底在类型层面成立（脏 DTO 降级语义保留）
  - **闭包赋值窄化误判**（AuthProvider `disposed`）：显式 `boolean` 注解
  - **校验等价化简**（auth.ts `isAuthSession`）：`typeof === 'object'` + `!== null` 合并为含 `null` 的联合判空，畸形值仍被后续属性校验拦下
- 验收：lint / test / build 全绿，修掉的每一处可由本次 commit 追溯。

## 7. 第三档（P2 规划，未实施）：逐步放开 `no-unsafe-*`

当前 6 条全关（见第 4 节），是类型安全最大敞口。按「扰动从小到大」逐条放开，**每条一个 commit**，src 先行、test 保持宽松：

| 批次 | 规则 | 预期 |
|---|---|---|
| P2-1 | `no-unsafe-argument` | 违规最少，先试水 |
| P2-2 | `no-unsafe-return` | 收口 api 层返回值 |
| P2-3 | `no-unsafe-assignment` | 常伴随 DTO 响应解析，配合收窄类型 |
| P2-4 | `no-unsafe-member-access` | 违规开始增多 |
| P2-5 | `no-unsafe-call` | 最大头，最后收 |

实施要点：

1. 每批开启前先跑 lint 收集违规清单，评估规模（>30 处先收窄类型再开规则）；
2. `src/test/**` 与 `*.test.*` 如确需宽松，用既有 config override 局部放宽（配置里已有测试 override 块），**不改全局**；
3. 修类型而非加 `eslint-disable`（`reportUnusedDisableDirectives` 已兜底）；
4. 每批验收：lint / test / build 全绿。

## 8. 命令速查

```bash
npm run lint        # 全仓检查（--max-warnings 0，警告即失败）
npm run lint:fix    # 自动修复（含 prefer-const 等可修复项）
npm run format      # Prettier 格式化
npm run format:check # Prettier 风格检查
```
