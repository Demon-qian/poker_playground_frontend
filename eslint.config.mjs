import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'eslint.config.mjs', '.eslintcache'],
  },
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.browser,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      // 第一档（见 docs/lint-rules.md §第一档）
      'no-var': 'error',
      'prefer-const': 'error',
      'eqeqeq': ['error', 'smart'],
      // 业务代码禁止裸 console.log；info/warn/error 口径与后端一致
      'no-console': ['error', { allow: ['info', 'warn', 'error'] }],
      '@typescript-eslint/only-throw-error': 'error',
      // 第二档：恒真/恒假与冗余判空检查（见 docs/lint-rules.md §第二档）
      '@typescript-eslint/no-unnecessary-condition': 'error',
      // Promise 误用检查；attributes: false 豁免 JSX 事件属性处的 async 回调（前端特有）
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      // 与原 .oxlintrc.json 对齐
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // 摸底显式 any 为 0（四评转正）：src 全程禁 any
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      // src 全程禁 async 无 await（测试在 override 放宽）
      '@typescript-eslint/require-await': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // 第三档 P2-1~P2-5：摸底 src 全部为零违规，五条一次落地（原豁免见 docs/lint-rules.md §第三档）
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      // 长期豁免（见 docs/lint-rules.md §4）：{} 作为泛型约束场景有用，与第三档无关
      '@typescript-eslint/no-empty-object-type': 'off',
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'src/test/**'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jsdom,
      },
    },
    rules: {
      // 测试文件放宽（分类见 backend/docs/lint-rules.md §7）：mock 链路天然 any；
      // no-unsafe-return 前端 test 本就 0 违规，未纳入放宽
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/require-await': 'off',
    },
  },
  {
    // 运维脚本（scripts/*.mjs）不在 tsconfig project 内：仅关闭类型感知规则，基础 lint 照跑
    // （注意顺序：disableTypeChecked 在前，languageOptions 后置避免被其覆盖）
    files: ['scripts/**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: { globals: { ...globals.node } },
  },
);
