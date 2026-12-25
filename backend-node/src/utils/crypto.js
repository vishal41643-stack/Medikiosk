import crypto from "node:crypto";
import argon2 from "argon2";

export async function hashPassword(plainPassword) {
  return argon2.hash(plainPassword, { type: argon2.argon2id });
}

export async function verifyPassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) {
    return false;
  }
  try {
    return await argon2.verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
}

export function generatePatientToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashPatientToken(token) {
  return crypto.createHash("sha256").update(String(token), "utf8").digest("hex");
}

export function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string") {
    return false;
  }
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}
