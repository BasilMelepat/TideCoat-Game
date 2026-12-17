import { createHmac, timingSafeEqual } from "node:crypto";

const sign = (playerId: string): string => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return createHmac("sha256", secret).update(playerId).digest("base64url");
};

export const issueToken = (playerId: string): string => `${playerId}.${sign(playerId)}`;

export const verifyToken = (header: string | undefined): string | null => {
  const [playerId, signature] = header?.replace(/^Bearer /, "").split(".") ?? [];
  if (!playerId || !signature) return null;
  const expected = Buffer.from(sign(playerId));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? playerId : null;
};
