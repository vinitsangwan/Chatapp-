import { env } from '../config/env.js';
import { LocalFileAdapter } from './localAdapter.js';
import { MongoAdapter } from './mongoAdapter.js';

let activeStore = null;

export async function initStore(options = {}) {
  const mode = (options.storageMode || env.STORAGE_MODE || 'auto').toLowerCase();
  const dataFile = options.dataFile || env.DATA_FILE;
  const mongoUri = options.mongoUri || env.MONGODB_URI;

  if (mode === 'local') {
    const adapter = new LocalFileAdapter(dataFile);
    await adapter.init();
    activeStore = adapter;
    return activeStore;
  }

  if (mode === 'mongodb') {
    const adapter = new MongoAdapter(mongoUri);
    await adapter.init();
    activeStore = adapter;
    return activeStore;
  }

  // Auto mode: try local MongoDB first, seamlessly fall back to offline LocalFileAdapter
  try {
    const mongo = new MongoAdapter(mongoUri);
    await mongo.init();
    activeStore = mongo;
    return activeStore;
  } catch (err) {
    console.warn(
      `[ChatApp DB] Local MongoDB not reachable (${err.message}). Using offline local file store: ${dataFile}`
    );
    const local = new LocalFileAdapter(dataFile);
    await local.init();
    activeStore = local;
    return activeStore;
  }
}

export function getStore() {
  if (!activeStore) {
    throw new Error('Database store not initialized. Call initStore() first.');
  }
  return activeStore;
}

export function setStore(storeInstance) {
  activeStore = storeInstance;
}
