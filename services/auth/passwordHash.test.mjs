import { describe, expect, it } from "vitest";
import {
  hashPassword,
  isPasswordHash,
  verifyPassword,
} from "./passwordHash.cjs";

describe("password hashing helpers", () => {
  it("stores a salted non-reversible scrypt hash", async () => {
    const stored = await hashPassword("correct horse battery staple");

    expect(stored).toMatch(/^scrypt:v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$/);
    expect(stored).not.toContain("correct horse battery staple");
    expect(isPasswordHash(stored)).toBe(true);
  });

  it("verifies correct passwords and rejects incorrect passwords", async () => {
    const stored = await hashPassword("s3cure passphrase");

    await expect(verifyPassword("s3cure passphrase", stored)).resolves.toBe(true);
    await expect(verifyPassword("wrong passphrase", stored)).resolves.toBe(false);
    await expect(verifyPassword("s3cure passphrase", "")).resolves.toBe(false);
  });

  it("rejects blank and short passwords before hashing", async () => {
    await expect(hashPassword("       ")).rejects.toThrow(/at least 8/i);
    await expect(hashPassword("short")).rejects.toThrow(/at least 8/i);
  });
});
