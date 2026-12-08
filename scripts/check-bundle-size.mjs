// 体积预算守卫（scripts/check-bundle-size.mjs，八评 P1-6）：
// 读 dist/assets/*.js 的 gzip 大小，超过预算则 exit 1——防止下次加依赖悄悄超预算。
// 用法：npm run build && node scripts/check-bundle-size.mjs（CI 在 build 之后执行）。
//
// 口径说明（九评 P1-2）：本脚本用 node:zlib gzipSync 默认级别（6），与 Vite 构建报表的
// gzip 实现不同——同一产物 Vite 报表值约高 4.7 kB（如 142.76 vs 147.49 kB）。
// 预算以**本脚本口径**为准（CI 门禁一致）；对外沟通/文档记录时两口径都注明，避免余量误判。
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = Number(process.env.BUNDLE_GZIP_BUDGET_KB ?? 160);
const assetsDir = new URL('../dist/assets/', import.meta.url);

let entries;
try {
  entries = readdirSync(assetsDir).filter((name) => name.endsWith('.js'));
} catch {
  console.error('未找到 dist/assets：请先执行 npm run build');
  process.exit(1);
}
if (entries.length === 0) {
  console.error('dist/assets 下没有 .js 产物：请先执行 npm run build');
  process.exit(1);
}

let failed = false;
for (const name of entries) {
  const raw = readFileSync(new URL(name, assetsDir));
  const gzipKb = gzipSync(raw).length / 1024;
  const status = gzipKb > BUDGET_KB ? '超预算' : 'OK';
  console.info(`${name}: gzip ${gzipKb.toFixed(2)} kB（预算 ${BUDGET_KB} kB）${status}`);
  if (gzipKb > BUDGET_KB) failed = true;
}

if (failed) {
  console.error(
    '体积超预算：说明原因，或改用按需加载（如 LazyMotion + domAnimation）后再合并',
  );
  process.exit(1);
}
console.info(
  `口径提示：Vite 报表口径约比本脚本高 4.7 kB；预算 ${BUDGET_KB} kB 以本脚本口径为准`,
);
console.info('体积预算检查通过');
