import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 与 app.js 保持一致，按 NODE_ENV 加载环境变量
const env = process.env.NODE_ENV || "development";
dotenv.config({ path: resolve(__dirname, "..", `.env.${env}`) });

const parseArgs = (argv) => {
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i];
    if (!item.startsWith("--")) continue;
    const raw = item.slice(2);
    const equalIndex = raw.indexOf("=");
    if (equalIndex > -1) {
      options[raw.slice(0, equalIndex)] = raw.slice(equalIndex + 1);
      continue;
    }
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      options[raw] = next;
      i++;
    } else {
      options[raw] = true;
    }
  }
  return options;
};

const args = parseArgs(process.argv.slice(2));
const CircleMapService = (await import("../services/circleMap.service.js"))
  .default;

const run = async () => {
  const service = new CircleMapService();
  if (args.stats) {
    const stats = await service.getAddressFillStats({
      circleId: args.circleId ? String(args.circleId) : undefined,
    });
    console.log("地址层级填充率统计：");
    console.log(`  有效点位: ${stats.total}`);
    console.log(`  province 非空: ${stats.province}`);
    console.log(`  city 非空: ${stats.city}`);
    console.log(`  district 非空: ${stats.district}`);
    console.log(`  township 非空: ${stats.township} (${stats.townshipRate}%)`);
    console.log(`  street 非空: ${stats.street}`);
    return 0;
  }

  const stats = await service.backfillCircleMapAddresses({
    circleId: args.circleId ? String(args.circleId) : undefined,
    batchSize: args.batchSize ? Number(args.batchSize) : 50,
    maxRetries: args.maxRetries !== undefined ? Number(args.maxRetries) : 2,
    maxBatches: args.maxBatches ? Number(args.maxBatches) : 200,
    dryRun: Boolean(args.dryRun),
  });

  console.log("地址回填完成：");
  console.log(`  扫描点位: ${stats.scanned}`);
  console.log(`  更新成功: ${stats.updated}`);
  console.log(`  失败条数: ${stats.failed}`);
  console.log(`  执行批次: ${stats.batches}`);
  if (args.dryRun) {
    console.log("  当前为 dryRun 模式，未写入数据库");
  }
  if (stats.errors.length > 0) {
    console.log("  失败明细:");
    stats.errors.forEach((item) => {
      console.log(`    - ${item.id}: ${item.message}`);
    });
  }
  return stats.failed > 0 ? 1 : 0;
};

try {
  const exitCode = await run();
  process.exit(exitCode);
} catch (error) {
  console.error(`地址回填异常终止: ${error.message}`);
  process.exit(1);
}
