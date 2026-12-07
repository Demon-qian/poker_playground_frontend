// 体积预算守卫（scripts/check-bundle-size.mjs，八评 P1-6）：
// 读 dist/assets/*.js 的 gzip 大小，超过预算则 exit 1——防止下次加依赖悄悄超预算。
// 用法：npm run build && node scripts/check-bundle-size.mjs（CI 在 build 之后执行）。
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
console.info('体积预算检查通过');
