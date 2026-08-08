const crypto = require("node:crypto");
const { promisify } = require("node:util");

const scryptAsync = promisify(crypto.scrypt);
const FORMAT_PREFIX = "scrypt:v1";
const KEY_LENGTH = 64;
const MIN_PASSWORD_LENGTH = 8;

const assertValidPassword = (password) => {
  const normalized = String(password || "");
  if (normalized.trim().length < MIN_PASSWORD_LENGTH) {
    throw new Error("Password must be at least 8 characters.");
  }
};

const isPasswordHash = (storedHash) => {
  const parts = String(storedHash || "").split(":");
  return parts.length === 4 && `${parts[0]}:${parts[1]}` === FORMAT_PREFIX && Boolean(parts[2]) && Boolean(parts[3]);
};

const hashPassword = async (password) => {
  assertValidPassword(password);
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(String(password), salt, KEY_LENGTH);
  return `${FORMAT_PREFIX}:${salt.toString("base64")}:${Buffer.from(derived).toString("base64")}`;
};

const verifyPassword = async (password, storedHash) => {
  if (!isPasswordHash(storedHash) || !String(password || "")) return false;
  const [, , saltText, hashText] = String(storedHash).split(":");
  try {
    const salt = Buffer.from(saltText, "base64");
    const expected = Buffer.from(hashText, "base64");
    const derived = await scryptAsync(String(password), salt, expected.length);
    const actual = Buffer.from(derived);
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
};

module.exports = {
  MIN_PASSWORD_LENGTH,
  assertValidPassword,
  hashPassword,
  isPasswordHash,
  verifyPassword,
};
