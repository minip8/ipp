/** Test files run in this many processes at once, each with a database and a Redis of its own. */
export const WORKERS = 4;

const DATABASE_URL =
  process.env.API_TEST_DATABASE_URL ?? 'postgres://ipp:ipp@127.0.0.1:5432/ipp_test';
const REDIS_URL = process.env.API_TEST_REDIS_URL ?? 'redis://127.0.0.1:6379/15';

/** The first worker's database is the configured one, the others' are named after it. */
export function databaseUrlOf(worker: number): string {
  const url = new URL(DATABASE_URL);
  if (worker > 1) url.pathname += `_w${worker}`;
  return url.toString();
}

/** Redis databases count down from the configured one. */
function redisUrlOf(worker: number): string {
  const url = new URL(REDIS_URL);
  const db = Number(url.pathname.slice(1) || 0) - (worker - 1);
  if (db < 0) throw new Error(`API_TEST_REDIS_URL must name database ${WORKERS - 1} or higher`);
  url.pathname = `/${db}`;
  return url.toString();
}

// 1 to WORKERS in a test process; not set in global setup.
const worker = Number(process.env.VITEST_POOL_ID ?? 1);

export const TEST_DATABASE_URL = databaseUrlOf(worker);
export const TEST_REDIS_URL = redisUrlOf(worker);
export const TEST_WEB_ORIGIN = 'http://web.test:3000';
