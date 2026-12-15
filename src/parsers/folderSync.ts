import { openDB, type IDBPDatabase } from 'idb';
import { parseFileBuffers, type FileBufferInput, type WorkerParseResult } from './parseWorkbooks';

const DB_NAME = 'cel-po-finder-handles';
const STORE_NAME = 'handles';
const FOLDER_KEY = 'po-data-dir';

interface FolderHandleLike {
  name: string;
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  values: () => AsyncIterable<FileSystemHandle>;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  }
  return dbPromise;
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    'showDirectoryPicker' in window &&
    window.isSecureContext
  );
}

export async function saveFolderHandle(handle: FolderHandleLike): Promise<void> {
  try {
    const db = await getDb();
    await db.put(STORE_NAME, handle, FOLDER_KEY);
  } catch {
    // IndexedDB unavailable in restricted environments
  }
}

export async function getSavedFolderHandle(): Promise<FolderHandleLike | null> {
  try {
    const db = await getDb();
    const h = await db.get(STORE_NAME, FOLDER_KEY);
    return (h as FolderHandleLike) || null;
  } catch {
    return null;
  }
}

export async function clearSavedFolderHandle(): Promise<void> {
  try {
    const db = await getDb();
    await db.delete(STORE_NAME, FOLDER_KEY);
  } catch {
    // ignore
  }
}

export async function pickPoDataFolder(): Promise<FolderHandleLike> {
  const picker = (window as unknown as { showDirectoryPicker: (opts?: { mode?: string }) => Promise<FolderHandleLike> })
    .showDirectoryPicker;
  const handle = await picker({ mode: 'read' });
  await saveFolderHandle(handle);
  return handle;
}

export async function readExcelFilesFromFolder(
  handle: FolderHandleLike,
  requestPerm = true
): Promise<File[]> {
  if (handle.queryPermission) {
    const perm = await handle.queryPermission({ mode: 'read' });
    if (perm !== 'granted') {
      if (!requestPerm || !handle.requestPermission) {
        throw new Error('Folder permission required — click Sync folder to grant read access.');
      }
      const next = await handle.requestPermission({ mode: 'read' });
      if (next !== 'granted') {
        throw new Error('Folder read permission was not granted.');
      }
    }
  }

  const files: File[] = [];
  for await (const entry of handle.values()) {
    if (entry.kind === 'file') {
      const f = await (entry as FileSystemFileHandle).getFile();
      if (/\.(xlsx|xls|xlsm|xlsb|csv)$/i.test(f.name) && !f.name.startsWith('~$')) {
        files.push(f);
      }
    }
  }
  return files;
}

let workerInstance: Worker | null = null;
let reqSeq = 1;

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    // Single-file offline HTML runs parsing cleanly in-thread
    return null;
  }
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('./xlsxWorker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      workerInstance = null;
    }
  }
  return workerInstance;
}

export async function parseExcelFiles(files: File[]): Promise<WorkerParseResult> {
  const buffers: FileBufferInput[] = await Promise.all(
    files.map(async (f) => ({
      name: f.name,
      lastModified: f.lastModified || Date.now(),
      buffer: await f.arrayBuffer(),
    }))
  );

  const worker = getWorker();
  if (!worker) {
    return parseFileBuffers(buffers);
  }

  return new Promise<WorkerParseResult>((resolve, reject) => {
    const id = reqSeq++;
    const onMsg = (ev: MessageEvent<{ id: number; ok: boolean; result?: WorkerParseResult; error?: string }>) => {
      if (ev.data.id !== id) return;
      worker.removeEventListener('message', onMsg);
      worker.removeEventListener('error', onErr);
      if (ev.data.ok && ev.data.result) resolve(ev.data.result);
      else reject(new Error(ev.data.error || 'Worker parse failed'));
    };
    const onErr = () => {
      worker.removeEventListener('message', onMsg);
      worker.removeEventListener('error', onErr);
      // Graceful fallback to main thread if worker fails to load
      try {
        resolve(parseFileBuffers(buffers));
      } catch (e) {
        reject(e);
      }
    };
    worker.addEventListener('message', onMsg);
    worker.addEventListener('error', onErr);
    worker.postMessage({ id, files: buffers });
  });
}
