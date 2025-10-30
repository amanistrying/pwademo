import { openDB } from 'idb';

const DB_NAME = 'student-db';
const STORE_NAME = 'pending-updates';
const DB_VERSION = 1;

// Initialize the database and object store
async function initDB() {
  const db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    },
  });
  return db;
}

/**
 * Saves an update to IndexedDB to be synced later.
 * It will overwrite any existing pending update for the same student.
 */
export async function saveForLater(studentUpdate) {
  const db = await initDB();
  await db.put(STORE_NAME, studentUpdate);
  console.log('Saved to IndexedDB:', studentUpdate);
}

/**
 * Retrieves all pending updates from IndexedDB.
 */
export async function getPendingUpdates() {
  const db = await initDB();
  return await db.getAll(STORE_NAME);
}

/**
 * Deletes all pending updates from IndexedDB after a successful sync.
 */
export async function clearAllPendingUpdates() {
  const db = await initDB();
  await db.clear(STORE_NAME);
  console.log('Cleared all pending updates from IndexedDB.');
}