import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultIdentitiesPath = fileURLToPath(new URL('../../../data/private/buyer-demo-identities.json', import.meta.url));
const defaultBuyersPath = fileURLToPath(new URL('../../../data/buyer/buyer-accounts.json', import.meta.url));

function makeError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

export function validateBuyerIdentityDataset(records) {
  if (!Array.isArray(records) || records.length !== 4) {
    throw makeError(500, 'invalid_identity_dataset', 'Buyer identity dataset must contain exactly 4 records.');
  }
  const ids = new Set();
  const aadhaars = new Set();
  const mobiles = new Set();

  for (const record of records) {
    if (!record || typeof record !== 'object') {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid buyer identity record.');
    }
    const { buyerId, demoAadhaar, demoMobile } = record;
    if (typeof buyerId !== 'string' || !/^BUY\d{3}$/.test(buyerId)) {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid buyerId in dataset.');
    }
    if (typeof demoAadhaar !== 'string' || !/^\d{12}$/.test(demoAadhaar)) {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid demoAadhaar in buyer dataset.');
    }
    if (typeof demoMobile !== 'string' || !/^\d{10}$/.test(demoMobile)) {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid demoMobile in buyer dataset.');
    }
    if (ids.has(buyerId) || aadhaars.has(demoAadhaar) || mobiles.has(demoMobile)) {
      throw makeError(500, 'invalid_identity_dataset', 'Duplicate identifier in buyer identity dataset.');
    }
    ids.add(buyerId);
    aadhaars.add(demoAadhaar);
    mobiles.add(demoMobile);
  }
  return records;
}

export class BuyerStorageService {
  constructor({
    identitiesPath = defaultIdentitiesPath,
    buyersPath = defaultBuyersPath,
  } = {}) {
    this.identitiesPath = identitiesPath;
    this.buyersPath = buyersPath;
    this.writeQueue = Promise.resolve();
  }

  async loadIdentities() {
    let raw;
    try {
      raw = await readFile(this.identitiesPath, 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT') {
        throw makeError(503, 'identity_dataset_missing', 'Buyer demo identity dataset is not configured.');
      }
      throw makeError(500, 'identity_dataset_unreadable', 'Unable to read buyer demo identity dataset.');
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw makeError(500, 'identity_dataset_corrupted', 'Buyer demo identity dataset is corrupted.');
    }
    return validateBuyerIdentityDataset(parsed);
  }

  async findIdentityByAadhaar(demoAadhaar) {
    if (typeof demoAadhaar !== 'string' || !/^\d{12}$/.test(demoAadhaar)) {
      return null;
    }
    const records = await this.loadIdentities();
    return records.find((entry) => entry.demoAadhaar === demoAadhaar) ?? null;
  }

  async readBuyers() {
    try {
      const raw = await readFile(this.buyersPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw makeError(500, 'buyers_storage_corrupted', 'Buyer accounts storage file is not an array.');
      }
      return parsed;
    } catch (error) {
      if (error?.code === 'ENOENT') {
        await this.writeJsonAtomic(this.buyersPath, []);
        return [];
      }
      if (error?.code === 'buyers_storage_corrupted') throw error;
      throw makeError(500, 'buyers_storage_corrupted', 'Unable to parse buyer accounts storage.');
    }
  }

  async findBuyerById(buyerId) {
    const buyers = await this.readBuyers();
    return buyers.find((b) => b.buyerId === buyerId) ?? null;
  }

  async findBuyerByAadhaar(demoAadhaar) {
    const buyers = await this.readBuyers();
    return buyers.find((b) => b.demoAadhaar === demoAadhaar) ?? null;
  }

  async findBuyerByMobile(mobile) {
    const buyers = await this.readBuyers();
    return buyers.find((b) => b.mobile === mobile) ?? null;
  }

  async createBuyer(record) {
    return this.serializedWrite(async () => {
      const buyers = await this.readBuyers();
      if (buyers.some((b) => b.buyerId === record.buyerId || b.demoAadhaar === record.demoAadhaar)) {
        throw makeError(409, 'duplicate_buyer', 'A buyer account already exists for this demo Aadhaar.');
      }
      if (buyers.some((b) => b.mobile === record.mobile)) {
        throw makeError(409, 'duplicate_mobile', 'A buyer account already exists with this mobile number.');
      }
      buyers.push(record);
      await this.writeJsonAtomic(this.buyersPath, buyers);
      return record;
    });
  }

  async updateBuyer(buyerId, updates) {
    return this.serializedWrite(async () => {
      const buyers = await this.readBuyers();
      const index = buyers.findIndex((b) => b.buyerId === buyerId);
      if (index === -1) {
        throw makeError(404, 'buyer_not_found', 'Registered buyer account was not found.');
      }
      const existing = buyers[index];
      const updated = {
        ...existing,
        fullName: updates.fullName ?? existing.fullName,
        state: updates.state ?? existing.state,
        district: updates.district ?? existing.district,
        taluk: updates.taluk ?? existing.taluk,
        village: updates.village ?? existing.village,
        preferredLanguage: updates.preferredLanguage ?? existing.preferredLanguage,
        // Immutable identity, linked mobile, and verification fields preserved explicitly
        buyerId: existing.buyerId,
        demoAadhaar: existing.demoAadhaar,
        mobile: existing.mobile,
        demoAadhaarValidated: existing.demoAadhaarValidated,
        simulatedOtpVerified: existing.simulatedOtpVerified,
        registrationCompleted: existing.registrationCompleted,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
      };
      buyers[index] = updated;
      await this.writeJsonAtomic(this.buyersPath, buyers);
      return updated;
    });
  }

  serializedWrite(task) {
    const next = this.writeQueue.then(task, task);
    this.writeQueue = next.catch(() => {});
    return next;
  }

  async writeJsonAtomic(targetPath, data) {
    await mkdir(dirname(targetPath), { recursive: true });
    const tempPath = join(dirname(targetPath), `.tmp-buyer-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
    await writeFile(tempPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    await rename(tempPath, targetPath);
  }
}
