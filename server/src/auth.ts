import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const KEY_LENGTH = 64;
const derive = promisify<string, Buffer, number, Buffer>(scrypt);

const safeEqual = (a: Buffer, b: Buffer): boolean => a.length === b.length && timingSafeEqual(a, b);

export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(16);
  const key = await derive(password, salt, KEY_LENGTH);
  return `${salt.toString("base64url")}.${key.toString("base64url")}`;
};

export const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
  const [salt, key] = stored.split(".");
  if (!salt || !key) return false;
  const actual = await derive(password, Buffer.from(salt, "base64url"), KEY_LENGTH);
  return safeEqual(actual, Buffer.from(key, "base64url"));
};

const sign = (payload: string): string => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return createHmac("sha256", secret).update(payload).digest("base64url");
};

export const issueToken = (playerId: string, now = Date.now()): string => {
  const payload = `${playerId}.${now + SESSION_MS}`;
  return `${payload}.${sign(payload)}`;
};

export const verifyToken = (header: string | undefined, now = Date.now()): string | null => {
  const [playerId, expiresAt, signature] = header?.replace(/^Bearer /, "").split(".") ?? [];
  if (!playerId || !expiresAt || !signature || Number(expiresAt) < now) return null;
  return safeEqual(Buffer.from(sign(`${playerId}.${expiresAt}`)), Buffer.from(signature)) ? playerId : null;
};
