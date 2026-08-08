import assert from "node:assert/strict";

// Import the shared extraction helpers (CommonJS module) from ESM.
import shared from "../services/extraction/extractionShared.cjs";
const {
  CONSULTANT_SCHEMA_RESULT,
  GRANT_SCHEMA_RESULT,
  normalizeConsultantData,
  normalizeGrantData,
  parseModelJson,
} = shared as any;

const runTest = (name: string, fn: () => void) => {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

const CONSULTANT_KEYS = Object.keys(CONSULTANT_SCHEMA_RESULT);
const GRANT_KEYS = Object.keys(GRANT_SCHEMA_RESULT);

// ── Consultant normalizer ─────────────────────────────────────────────────────
runTest("normalizeConsultantData returns exactly the 17 client-contract keys", () => {
  const out = normalizeConsultantData({
    vendorName: " Acme Consulting ",
    panNo: "ABCDE1234F",
    grossAmount: "1,20,000",
    gstPercent: "18",
    autoPosting: "yes",
    somethingExtra: "should be dropped",
  });
  assert.deepEqual(Object.keys(out).sort(), CONSULTANT_KEYS.sort());
  assert.equal(out.vendorName, "Acme Consulting", "trims strings");
  assert.equal(out.grossAmount, 120000, "coerces number, strips commas");
  assert.equal(out.gstPercent, 18);
  assert.equal(out.autoPosting, "Y", "coerces yes -> Y");
  assert.equal(out.tdsRuleName, null, "missing -> null");
  assert.equal((out as any).somethingExtra, undefined, "no extra keys leak");
});

runTest("normalizeConsultantData: empty/garbage input -> all-null shape", () => {
  const out = normalizeConsultantData({});
  assert.deepEqual(Object.keys(out).sort(), CONSULTANT_KEYS.sort());
  assert.equal(Object.values(out).every((v) => v === null), true);
});

runTest("normalizeConsultantData: autoPosting 'N'/false-ish -> N/null", () => {
  assert.equal(normalizeConsultantData({ autoPosting: "no" }).autoPosting, "N");
  assert.equal(normalizeConsultantData({ autoPosting: "" }).autoPosting, null);
});

// ── Grant normalizer ──────────────────────────────────────────────────────────
runTest("normalizeGrantData returns exactly the 10 client-contract keys", () => {
  const out = normalizeGrantData({
    nameOfGrantor: "Ford Foundation",
    code: "FF-EDUC-01",
    periodStart: "2026-04-01",
    approvedGrantAmount: "5,00,000",
    auditedFUC: "Yes",
    status: "Active",
    additionalDetails: "should be dropped",
  });
  assert.deepEqual(Object.keys(out).sort(), GRANT_KEYS.sort());
  assert.equal(out.nameOfGrantor, "Ford Foundation");
  assert.equal(out.approvedGrantAmount, 500000, "coerces number");
  assert.equal(out.auditedFUC, "Y", "coerces Yes -> Y");
  assert.equal(out.periodEnd, null, "missing -> null");
  assert.equal((out as any).additionalDetails, undefined, "no extra keys leak");
});

// ── Tolerant JSON parse ───────────────────────────────────────────────────────
runTest("parseModelJson extracts JSON from surrounding text / code fences", () => {
  assert.deepEqual(parseModelJson('{"a":1}'), { a: 1 });
  assert.deepEqual(
    parseModelJson('Here is the result:\n```json\n{"a":1,"b":"x"}\n```\nDone.'),
    { a: 1, b: "x" },
  );
  assert.deepEqual(parseModelJson("not json at all"), {});
  assert.deepEqual(parseModelJson(""), {});
  assert.deepEqual(parseModelJson(null as any), {});
});

console.log("\nAll AI-extraction normalizer tests passed.");
