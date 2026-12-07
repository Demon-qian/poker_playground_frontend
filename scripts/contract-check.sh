#!/usr/bin/env bash
# 契约联动检查：frontend 契约（kind 文案映射等）改动后，一键跑 backend 的 lint + test
# 验证对侧兼容。前提：backend 与 frontend 同级目录（默认布局）且已 npm install。
# CI 侧跨仓库自动触发的 PAT 预埋见 .github/workflows/ci.yml 注释块。
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
echo "契约检查目标：$ROOT/backend"
cd "$ROOT/backend"
npm run lint
npm test
echo "backend 契约检查通过"
