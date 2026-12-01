import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export function createAppError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

export class JsonStore {
  constructor(filePath, { defaultValue = [], validate } = {}) {
    this.filePath = filePath;
    this.defaultValue = defaultValue;
    this.validate = validate;
    this.writeQueue = Promise.resolve();
    this.coordinator = null;
    this.coordinatorKey = null;
  }

  attachCoordinator(coordinator, key) {
    this.coordinator = coordinator;
    this.coordinatorKey = key;
  }

  async read() {
    let raw;
    try {
      raw = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT') {
        const initial = structuredClone(this.defaultValue);
        await this.writeAtomic(initial);
        return initial;
      }
      throw createAppError(500, 'storage_unreadable', `Unable to read storage file.`);
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw createAppError(500, 'storage_corrupted', `Storage file contains invalid JSON.`);
    }

    if (typeof this.validate === 'function') {
      this.validate(parsed);
    } else if (Array.isArray(this.defaultValue) && !Array.isArray(parsed)) {
      throw createAppError(500, 'storage_corrupted', `Storage file must contain an array.`);
    } else if (!Array.isArray(this.defaultValue) && (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))) {
      throw createAppError(500, 'storage_corrupted', `Storage file must contain an object.`);
    }

    return parsed;
  }

  async writeAtomic(data) {
    if (typeof this.validate === 'function') {
      this.validate(data);
    }
    await mkdir(dirname(this.filePath), { recursive: true });
    const tempPath = join(
      dirname(this.filePath),
      `.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
    );
    await writeFile(tempPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    await rename(tempPath, this.filePath);
  }

  serialized(task) {
    const next = this.writeQueue.then(task, task);
    this.writeQueue = next.catch(() => {});
    return next;
  }

  async update(mutator) {
    if (this.coordinator && this.coordinatorKey) {
      return this.coordinator.run(async (working) => {
        const current = working[this.coordinatorKey];
        const result = await mutator(current);
        if (result && typeof result === 'object' && Object.hasOwn(result, 'data')) {
          working[this.coordinatorKey] = result.data;
          return result.value;
        }
        return result;
      });
    }
    return this.serialized(async () => {
      const current = await this.read();
      const result = await mutator(current);
      if (result && typeof result === 'object' && Object.hasOwn(result, 'data')) {
        await this.writeAtomic(result.data);
        return result.value;
      }
      await this.writeAtomic(current);
      return result;
    });
  }
}

export class CoordinatedStoreGroup {
  constructor(stores = {}, { journalPath = null } = {}) {
    this.stores = stores;
    this.queue = Promise.resolve();
    const firstStore = Object.values(stores)[0];
    this.journalPath = journalPath || (firstStore ? join(dirname(firstStore.filePath), '.coord-recovery-journal.json') : null);
    for (const [name, store] of Object.entries(stores)) {
      if (typeof store?.attachCoordinator === 'function') {
        store.attachCoordinator(this, name);
      }
    }
  }

  run(task) {
    const next = this.queue.then(() => this.#executeWithRollback(task), () => this.#executeWithRollback(task));
    this.queue = next.catch(() => {});
    return next;
  }

  async #writeJournalAtomic(payload) {
    if (!this.journalPath) return;
    await mkdir(dirname(this.journalPath), { recursive: true });
    const tempPath = join(
      dirname(this.journalPath),
      `.tmp-journal-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
    );
    await writeFile(tempPath, JSON.stringify(payload) + '\n', 'utf8');
    await rename(tempPath, this.journalPath);
  }

  async #clearJournal() {
    if (!this.journalPath) return;
    await unlink(this.journalPath).catch((err) => {
      if (err?.code !== 'ENOENT') throw err;
    });
  }

  async recover() {
    if (!this.journalPath) return false;
    let raw;
    try {
      raw = await readFile(this.journalPath, 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT') return false;
      throw error;
    }

    let journal;
    try {
      journal = JSON.parse(raw);
    } catch {
      // Truncated journal before commit started; original stores remain intact.
      await this.#clearJournal();
      return false;
    }

    if (journal?.status === 'pending' && journal.snapshots && typeof journal.snapshots === 'object') {
      for (const [name, snapshot] of Object.entries(journal.snapshots)) {
        const store = this.stores[name];
        if (!store) continue;
        await store.serialized(async () => {
          await store.writeAtomic(snapshot);
        });
      }
      await this.#clearJournal();
      return true;
    }

    await this.#clearJournal();
    return false;
  }

  async #executeWithRollback(task) {
    await this.recover();
    const entries = Object.entries(this.stores);
    const snapshots = {};
    const committed = [];

    for (const [name, store] of entries) {
      snapshots[name] = await store.read();
    }

    const working = structuredClone(snapshots);
    const result = await task(working);

    const changed = [];
    for (const [name, store] of entries) {
      if (JSON.stringify(working[name]) !== JSON.stringify(snapshots[name])) {
        changed.push([name, store]);
      }
    }

    if (changed.length === 0) {
      return result;
    }

    const changedSnapshots = Object.fromEntries(changed.map(([name]) => [name, snapshots[name]]));
    await this.#writeJournalAtomic({
      version: 1,
      status: 'pending',
      startedAt: new Date().toISOString(),
      snapshots: changedSnapshots,
    });

    try {
      for (const [name, store] of changed) {
        await store.serialized(async () => {
          await store.writeAtomic(working[name]);
        });
        committed.push([name, store]);
      }
      await this.#clearJournal();
      return result;
    } catch (error) {
      for (const [name, store] of committed.reverse()) {
        try {
          await store.serialized(async () => {
            await store.writeAtomic(snapshots[name]);
          });
        } catch {
          // Best-effort rollback on disk failure; journal remains for recovery.
        }
      }
      throw error;
    }
  }
}
