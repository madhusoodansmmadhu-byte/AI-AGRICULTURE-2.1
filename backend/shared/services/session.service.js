import crypto from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultSessionsPath = fileURLToPath(new URL('../../../data/private/sessions.json', import.meta.url));
export const defaultBuyerSessionsPath = fileURLToPath(new URL('../../../data/private/buyer-sessions.json', import.meta.url));
const DEFAULT_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days for local demo

export const FARMER_SESSION_COOKIE_NAME = 'agri_farmer_session';
export const BUYER_SESSION_COOKIE_NAME = 'agri_buyer_session';
export const SESSION_COOKIE_NAME = FARMER_SESSION_COOKIE_NAME;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export class SessionService {
  constructor({
    sessionsPath = defaultSessionsPath,
    ttlMs = DEFAULT_TTL_MS,
    cookieName = FARMER_SESSION_COOKIE_NAME,
    subjectKey = 'farmerId',
  } = {}) {
    this.sessionsPath = sessionsPath;
    this.ttlMs = ttlMs;
    this.cookieName = cookieName;
    this.subjectKey = subjectKey;
    this.writeQueue = Promise.resolve();
  }

  async readSessions() {
    try {
      const raw = await readFile(this.sessionsPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error('sessions_storage_corrupted');
      }
      return parsed;
    } catch (error) {
      if (error?.code === 'ENOENT') {
        await this.writeJsonAtomic(this.sessionsPath, []);
        return [];
      }
      throw error;
    }
  }

  async createSession(subjectId) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const now = Date.now();
    const record = {
      sessionId: crypto.randomBytes(12).toString('hex'),
      tokenHash,
      subjectId,
      [this.subjectKey]: subjectId,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + this.ttlMs).toISOString(),
      revoked: false,
    };

    await this.serializedWrite(async () => {
      const sessions = await this.readSessions();
      const active = sessions.filter((s) => !s.revoked && Date.parse(s.expiresAt) > now);
      active.push(record);
      await this.writeJsonAtomic(this.sessionsPath, active);
    });

    return { rawToken, expiresAt: record.expiresAt };
  }

  async validateSession(rawToken) {
    if (typeof rawToken !== 'string' || rawToken.length < 32) return null;
    const tokenHash = hashToken(rawToken);
    const sessions = await this.readSessions();
    const now = Date.now();
    const match = sessions.find((s) => s.tokenHash === tokenHash && !s.revoked && Date.parse(s.expiresAt) > now);
    return match ?? null;
  }

  async revokeSession(rawToken) {
    if (typeof rawToken !== 'string' || !rawToken) return false;
    const tokenHash = hashToken(rawToken);
    return this.serializedWrite(async () => {
      const sessions = await this.readSessions();
      let changed = false;
      for (const session of sessions) {
        if (session.tokenHash === tokenHash && !session.revoked) {
          session.revoked = true;
          session.revokedAt = new Date().toISOString();
          changed = true;
        }
      }
      if (changed) {
        await this.writeJsonAtomic(this.sessionsPath, sessions);
      }
      return changed;
    });
  }

  cookieOptions(request) {
    const isSecure = process.env.NODE_ENV === 'production' || Boolean(request?.secure);
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecure,
      maxAge: this.ttlMs,
      path: '/',
    };
  }

  serializedWrite(task) {
    const next = this.writeQueue.then(task, task);
    this.writeQueue = next.catch(() => {});
    return next;
  }

  async writeJsonAtomic(targetPath, data) {
    await mkdir(dirname(targetPath), { recursive: true });
    const tempPath = join(dirname(targetPath), `.tmp-sess-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
    await writeFile(tempPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
    await rename(tempPath, targetPath);
  }
}
