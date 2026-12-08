// 体积预算守卫（scripts/check-bundle-size.mjs，八评 P1-6 / 十一评 P2-10）：
// 读 dist/assets/*.js 与 *.css 的 gzip 大小，超预算则 exit 1
// ——防止加依赖（JS）或加线稿/视觉层（CSS）悄悄超预算。
// 用法：npm run build && node scripts/check-bundle-size.mjs（CI 在 build 之后执行）。
//
// 口径说明（九评 P1-2 / 十一评 P1-7）：本脚本用 node:zlib gzipSync 默认级别（6），与 Vite
// 构建报表的 gzip 实现不同（Vite 报表通常略高，差值随依赖与压缩策略漂移，不写死换算值）。
// 预算以**本脚本口径**为准（CI 门禁一致）；Vite 报表口径见 build 输出。
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const JS_BUDGET_KB = Number(process.env.BUNDLE_GZIP_BUDGET_KB ?? 160);
const CSS_BUDGET_KB = Number(process.env.BUNDLE_CSS_GZIP_BUDGET_KB ?? 12);
const assetsDir = new URL('../dist/assets/', import.meta.url);

let entries;
try {
  entries = readdirSync(assetsDir).filter(
    (name) => name.endsWith('.js') || name.endsWith('.css'),
  );
} catch {
  console.error('未找到 dist/assets：请先执行 npm run build');
  process.exit(1);
}
if (entries.length === 0) {
  console.error('dist/assets 下没有产物：请先执行 npm run build');
  process.exit(1);
}

let failed = false;
for (const name of entries) {
  const raw = readFileSync(new URL(name, assetsDir));
  const gzipKb = gzipSync(raw).length / 1024;
  const budget = name.endsWith('.css') ? CSS_BUDGET_KB : JS_BUDGET_KB;
  const status = gzipKb > budget ? '超预算' : 'OK';
  console.info(`${name}: gzip ${gzipKb.toFixed(2)} kB（预算 ${budget} kB）${status}`);
  if (gzipKb > budget) failed = true;
}

if (failed) {
  console.error(
    '体积超预算：说明原因，或改用按需加载（JS）/ 精简线稿路径（CSS）后再合并',
  );
  process.exit(1);
}
console.info('体积预算检查通过（JS 与 CSS）');
