import { initStore } from '../db/store.js';
import { ensureSeedData } from './seedData.js';

async function runSeed() {
  const forceReset = process.argv.includes('--reset');
  const store = await initStore();
  const result = await ensureSeedData({ forceReset });
  console.log(
    `[ChatApp Seed] mode=${store.mode} seeded=${result.seeded} users=${result.userCount}`
  );
  await store.close();
}

runSeed().catch((err) => {
  console.error('[ChatApp Seed Failed]', err);
  process.exit(1);
});
