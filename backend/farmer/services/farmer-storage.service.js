import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultIdentitiesPath = fileURLToPath(new URL('../../../data/private/demo-identities.json', import.meta.url));
const defaultFarmersPath = fileURLToPath(new URL('../../../data/farmer/farmers.json', import.meta.url));

function makeError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

export function validateIdentityDataset(records) {
  if (!Array.isArray(records) || records.length !== 4) {
    throw makeError(500, 'invalid_identity_dataset', 'Identity dataset must contain exactly 4 records.');
  }
  const ids = new Set();
  const aadhaars = new Set();
  const mobiles = new Set();

  for (const record of records) {
    if (!record || typeof record !== 'object') {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid identity record.');
    }
    const { farmerId, demoAadhaar, demoMobile, referencePhoto } = record;
    if (typeof farmerId !== 'string' || !/^F\d{3}$/.test(farmerId)) {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid farmerId in dataset.');
    }
    if (typeof demoAadhaar !== 'string' || !/^\d{12}$/.test(demoAadhaar)) {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid demoAadhaar in dataset.');
    }
    if (typeof demoMobile !== 'string' || !/^\d{10}$/.test(demoMobile)) {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid demoMobile in dataset.');
    }
    if (typeof referencePhoto !== 'string' || !/^[\w-]+\.(jpg|jpeg|png)$/i.test(referencePhoto)) {
      throw makeError(500, 'invalid_identity_dataset', 'Invalid referencePhoto in dataset.');
    }
    if (ids.has(farmerId) || aadhaars.has(demoAadhaar) || mobiles.has(demoMobile)) {
      throw makeError(500, 'invalid_identity_dataset', 'Duplicate identifier in identity dataset.');
    }
    ids.add(farmerId);
    aadhaars.add(demoAadhaar);
    mobiles.add(demoMobile);
  }
  return records;
}

export class FarmerStorageService {
  constructor({
    identitiesPath = defaultIdentitiesPath,
    farmersPath = defaultFarmersPath,
  } = {}) {
    this.identitiesPath = identitiesPath;
    this.farmersPath = farmersPath;
    this.writeQueue = Promise.resolve();
  }

  async loadIdentities() {
    let raw;
    try {
      raw = await readFile(this.identitiesPath, 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT') {
        throw makeError(503, 'identity_dataset_missing', 'Demo identity dataset is not configured.');
      }
      throw makeError(500, 'identity_dataset_unreadable', 'Unable to read demo identity dataset.');
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw makeError(500, 'identity_dataset_corrupted', 'Demo identity dataset is corrupted.');
    }
    return validateIdentityDataset(parsed);
  }

  async findIdentityByAadhaar(demoAadhaar) {
    if (typeof demoAadhaar !== 'string' || !/^\d{12}$/.test(demoAadhaar)) {
      return null;
    }
    const records = await this.loadIdentities();
    return records.find((entry) => entry.demoAadhaar === demoAadhaar) ?? null;
  }

  async readFarmers() {
    try {
      const raw = await readFile(this.farmersPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw makeError(500, 'farmers_storage_corrupted', 'Farmer storage file is not an array.');
      }
      return parsed;
    } catch (error) {
      if (error?.code === 'ENOENT') {
        await this.writeJsonAtomic(this.farmersPath, []);
        return [];
      }
      if (error?.code === 'farmers_storage_corrupted') throw error;
      throw makeError(500, 'farmers_storage_corrupted', 'Unable to parse farmer storage.');
    }
  }

  async findFarmerById(farmerId) {
    const farmers = await this.readFarmers();
    return farmers.find((f) => f.farmerId === farmerId) ?? null;
  }

  async findFarmerByAadhaar(demoAadhaar) {
    const farmers = await this.readFarmers();
    return farmers.find((f) => f.demoAadhaar === demoAadhaar) ?? null;
  }

  async findFarmerByMobile(mobile) {
    const farmers = await this.readFarmers();
    return farmers.find((f) => f.mobile === mobile) ?? null;
  }

  async createFarmer(record) {
    return this.serializedWrite(async () => {
      const farmers = await this.readFarmers();
      if (farmers.some((f) => f.farmerId === record.farmerId || f.demoAadhaar === record.demoAadhaar)) {
        throw makeError(409, 'duplicate_farmer', 'A farmer account already exists for this demo Aadhaar.');
      }
      if (farmers.some((f) => f.mobile === record.mobile)) {
        throw makeError(409, 'duplicate_mobile', 'A farmer account already exists with this mobile number.');
      }
      farmers.push(record);
      await this.writeJsonAtomic(this.farmersPath, farmers);
      return record;
    });
  }

  async updateFarmer(farmerId, updates) {
    return this.serializedWrite(async () => {
      const farmers = await this.readFarmers();
      const index = farmers.findIndex((f) => f.farmerId === farmerId);
      if (index === -1) {
        throw makeError(404, 'farmer_not_found', 'Registered farmer account was not found.');
      }
      const existing = farmers[index];
      if (updates.mobile && farmers.some((f) => f.farmerId !== farmerId && f.mobile === updates.mobile)) {
        throw makeError(409, 'duplicate_mobile', 'An account already exists with this mobile number.');
      }
      const updated = {
        ...existing,
        fullName: updates.fullName ?? existing.fullName,
        mobile: updates.mobile ?? existing.mobile,
        state: updates.state ?? existing.state,
        district: updates.district ?? existing.district,
        taluk: updates.taluk ?? existing.taluk,
        village: updates.village ?? existing.village,
        preferredLanguage: updates.preferredLanguage ?? existing.preferredLanguage,
        // Immutable identity and verification fields preserved explicitly
        farmerId: existing.farmerId,
        demoAadhaar: existing.demoAadhaar,
        registrationMethod: existing.registrationMethod,
        demoAadhaarValidated: existing.demoAadhaarValidated,
        simulatedCameraVerified: existing.simulatedCameraVerified,
        simulatedOtpVerified: existing.simulatedOtpVerified,
        registrationCompleted: existing.registrationCompleted,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
      };
      farmers[index] = updated;
      await this.writeJsonAtomic(this.farmersPath, farmers);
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
    const tempPath = join(dirname(targetPath), `.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
    await writeFile(tempPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    await rename(tempPath, targetPath);
  }
}
