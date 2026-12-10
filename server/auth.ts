import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Db } from "./db.ts";

const SESSION_DAYS = 14;
export const MIN_PASSWORD_LENGTH = 12;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, key] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64");
  const got = scryptSync(password, Buffer.from(salt, "base64"), expected.length, {
    N: 2 ** 15,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return timingSafeEqual(expected, got);
}

export function setAdminPassword(db: Db, password: string) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères.`);
  }
  db.prepare(
    `INSERT INTO admin (id, password_hash) VALUES (1, ?)
     ON CONFLICT (id) DO UPDATE SET password_hash = excluded.password_hash,
       updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`,
  ).run(hashPassword(password));
  // A new password signs out every open session.
  db.prepare("DELETE FROM session").run();
}

export function adminConfigured(db: Db) {
  return db.prepare("SELECT 1 FROM admin WHERE id = 1").get() !== undefined;
}

const sha = (token: string) => createHash("sha256").update(token).digest("hex");

/** Checks the password and opens a session. Returns the raw token for the cookie, or null. */
export function login(db: Db, password: string): string | null {
  const row = db.prepare("SELECT password_hash FROM admin WHERE id = 1").get() as
    | { password_hash: string }
    | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) return null;
  const token = randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM session WHERE expires_at < ?").run(Date.now());
  db.prepare("INSERT INTO session (token_hash, expires_at) VALUES (?, ?)").run(
    sha(token),
    Date.now() + SESSION_DAYS * 86_400_000,
  );
  return token;
}

export function sessionValid(db: Db, token: string | undefined): boolean {
  if (!token) return false;
  const row = db.prepare("SELECT expires_at FROM session WHERE token_hash = ?").get(sha(token)) as
    | { expires_at: number }
    | undefined;
  return row !== undefined && row.expires_at > Date.now();
}

export function logout(db: Db, token: string | undefined) {
  if (token) db.prepare("DELETE FROM session WHERE token_hash = ?").run(sha(token));
}

export const SESSION_MAX_AGE = SESSION_DAYS * 86_400;

/** Slows down password guessing: 5 wrong tries per address, then a 15-minute wait. */
export class LoginThrottle {
  private tries = new Map<string, { count: number; until: number }>();
  private readonly limit = 5;
  private readonly windowMs = 15 * 60_000;

  blockedFor(ip: string, now = Date.now()): number {
    const t = this.tries.get(ip);
    if (!t || t.until < now) return 0;
    return t.count >= this.limit ? t.until - now : 0;
  }

  fail(ip: string, now = Date.now()) {
    const t = this.tries.get(ip);
    if (!t || t.until < now) this.tries.set(ip, { count: 1, until: now + this.windowMs });
    else t.count++;
  }

  succeed(ip: string) {
    this.tries.delete(ip);
  }
}
