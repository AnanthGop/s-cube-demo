import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { resolveFyTds } from "../components/requisitions/tdsSchedule.ts";
import { parseScheduleDate } from "../components/requisitions/scheduleDateUtils.ts";
import { buildRentVoucherSnapshots } from "../components/requisitions/rentVoucherUtils.ts";
import { buildConsultantVoucherSnapshots } from "../components/requisitions/consultantVoucherUtils.ts";

const runTest = (name: string, fn: () => void) => {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as T;

const adminTds = readJson<any[]>("../json_files/admin_tds.json");
const adminFy = readJson<any[]>("../json_files/admin_fy.json");
const rentRecords = readJson<any[]>(
  "../json_files/Requisitions/rent/records.json",
);
const consultantRecords = readJson<any[]>(
  "../json_files/Requisitions/consultant/records.json",
);

const rule194I = (fy: string) => ({
  fy,
  type: "Rent of Land and Building",
  section: "194I",
  rate: 10,
  threshold: 240000,
  status: "Active",
});

// ── resolveFyTds ────────────────────────────────────────────────────────────
runTest("resolveFyTds: applies when FY total crosses threshold", () => {
  const r = resolveFyTds({
    fyName: "2026-2027",
    fyTotal: 300000,
    section: "194I",
    tdsRules: [rule194I("2026-2027")],
  });
  assert.equal(r.applies, true);
  assert.equal(r.rate, 10);
  assert.equal(r.threshold, 240000);
});

runTest("resolveFyTds: no TDS when FY total below threshold", () => {
  const r = resolveFyTds({
    fyName: "2026-2027",
    fyTotal: 144000,
    section: "194I",
    tdsRules: [rule194I("2026-2027")],
  });
  assert.equal(r.applies, false);
});

runTest("resolveFyTds: falls back to prior-FY rule when this FY has none", () => {
  const r = resolveFyTds({
    fyName: "2027-2028", // no rule for this FY
    fyTotal: 491400,
    section: "194I",
    tdsRules: [rule194I("2025-2026"), rule194I("2026-2027")],
  });
  assert.equal(r.applies, true, "should still deduct via fallback rule");
  assert.equal(r.threshold, 240000);
  assert.equal(r.rate, 10);
});

runTest("resolveFyTds: record rate overrides the rule rate", () => {
  const r = resolveFyTds({
    fyName: "2026-2027",
    fyTotal: 141600,
    section: "194J",
    recordRate: 2,
    tdsRules: [
      {
        fy: "2026-2027",
        type: "Fees for Professional Services",
        section: "194J",
        rate: 10,
        threshold: 30000,
        status: "Active",
      },
    ],
  });
  assert.equal(r.applies, true);
  assert.equal(r.rate, 2, "consultant's own 2% must win over the rule's 10%");
});

runTest("resolveFyTds: default threshold when no rule at all", () => {
  const r = resolveFyTds({
    fyName: "2030-2031",
    fyTotal: 250000,
    section: "194I",
    recordRate: 10,
    tdsRules: [],
  });
  assert.equal(r.threshold, 240000);
  assert.equal(r.applies, true);
});

// ── parseScheduleDate ───────────────────────────────────────────────────────
runTest("parseScheduleDate: accepts multiple formats", () => {
  const expect = (raw: string, y: number, m: number, d: number) => {
    const dt = parseScheduleDate(raw);
    assert.ok(dt, `expected ${raw} to parse`);
    assert.equal(dt!.getFullYear(), y);
    assert.equal(dt!.getMonth(), m);
    assert.equal(dt!.getDate(), d);
  };
  expect("2027-03-31", 2027, 2, 31); // ISO padded
  expect("2027-3-31", 2027, 2, 31); // ISO unpadded
  expect("2027/03/31", 2027, 2, 31); // ISO slash
  expect("31/03/2027", 2027, 2, 31); // DD/MM/YYYY
  expect("31-03-2027", 2027, 2, 31); // DD-MM-YYYY
  expect("31-Mar-2027", 2027, 2, 31); // month name
  expect("31 Mar 2027", 2027, 2, 31); // month name spaced
  assert.equal(parseScheduleDate("not-a-date"), null);
  assert.equal(parseScheduleDate(""), null);
});

// ── Rent integration ────────────────────────────────────────────────────────
const rentSnaps = buildRentVoucherSnapshots(rentRecords, adminFy, adminTds);
const rentLandlord = (fyName: string, name: string) =>
  rentSnaps
    .find((s) => s.financialYearName === fyName)
    ?.landlords.find((l) => l.landlordName === name);

runTest("rent: Meridian gets TDS in FY25-26 (324k > 2.4L)", () => {
  const m = rentLandlord("2025-2026", "Meridian Workspace Pvt Ltd");
  assert.ok(m, "Meridian should appear in FY25-26");
  const withTds = m!.monthlyDetails.filter((d) => d.amount > 0 && d.tdsAmount > 0);
  assert.ok(withTds.length > 0, "expected TDS rows in FY25-26");
});

runTest("rent: Meridian has NO TDS in FY26-27 (1.47L < 2.4L)", () => {
  const m = rentLandlord("2026-2027", "Meridian Workspace Pvt Ltd");
  assert.ok(m, "Meridian should still appear in FY26-27");
  const anyTds = m!.monthlyDetails.some((d) => d.tdsAmount > 0);
  assert.equal(anyTds, false, "FY26-27 total is below threshold -> no TDS");
});

runTest("rent: Asha gets TDS in FY27-28 via fallback rule", () => {
  const a = rentLandlord("2027-2028", "Asha Properties LLP");
  assert.ok(a, "Asha should appear in FY27-28");
  const withTds = a!.monthlyDetails.filter((d) => d.amount > 0 && d.tdsAmount > 0);
  assert.ok(
    withTds.length > 0,
    "FY27-28 has no admin_tds rule; fallback should still deduct",
  );
});

// ── Consultant integration ──────────────────────────────────────────────────
const consultSnaps = buildConsultantVoucherSnapshots(
  consultantRecords,
  adminFy,
  [],
  adminTds,
);
const consultant = (fyName: string, name: string) =>
  consultSnaps
    .find((s) => s.financialYearName === fyName)
    ?.consultants.find((c) => c.consultantName === name);

runTest("consultant: Consultant B TDS uses its own 2% (not global 10%)", () => {
  const c = consultant("2026-2027", "Consultant B");
  assert.ok(c, "Consultant B should appear in FY26-27");
  const posting = c!.monthlyDetails.find(
    (d) => d.amount > 0 && (d.grossAmount ?? 0) > 0,
  );
  assert.ok(posting, "expected a posting month");
  const ratio = posting!.tdsAmount / (posting!.grossAmount as number);
  assert.ok(
    Math.abs(ratio - 0.02) < 1e-6,
    `expected 2% TDS, got ${(ratio * 100).toFixed(2)}%`,
  );
});

runTest("consultant: Consultant A TDS uses its own 10%", () => {
  const c = consultant("2026-2027", "Consultant A");
  assert.ok(c, "Consultant A should appear in FY26-27");
  const posting = c!.monthlyDetails.find(
    (d) => d.amount > 0 && (d.grossAmount ?? 0) > 0,
  );
  assert.ok(posting, "expected a posting month");
  const ratio = posting!.tdsAmount / (posting!.grossAmount as number);
  assert.ok(
    Math.abs(ratio - 0.1) < 1e-6,
    `expected 10% TDS, got ${(ratio * 100).toFixed(2)}%`,
  );
});

// ── North Star: changing the rent amount re-drives the schedule + flips TDS ──
// Mirrors editing the amount in the front-end form (which writes both
// rentAmount and currentRent) and the schedule being recomputed from records.
const northStar = rentRecords.find((r: any) => /North Star/i.test(r.landlordName));

const northStarLandlord = (amount: number) => {
  const edited = rentRecords.map((r: any) =>
    r === northStar ? { ...r, rentAmount: amount, currentRent: amount } : r,
  );
  return buildRentVoucherSnapshots(edited, adminFy, adminTds)
    .find((s) => s.financialYearName === "2026-2027")
    ?.landlords.find((l) => l.landlordName === "North Star Trust");
};

runTest("North Star @18000/mo (2.16L < 2.4L): schedule has 12 months, no TDS", () => {
  const ns = northStarLandlord(18000);
  assert.ok(ns, "North Star should appear in FY26-27");
  const payable = ns!.monthlyDetails.filter((d) => d.amount > 0);
  assert.equal(payable.length, 12);
  assert.equal(
    payable.every((d) => d.amount === 18000),
    true,
    "each month uses the edited amount",
  );
  assert.equal(payable.some((d) => d.tdsAmount > 0), false);
});

runTest("North Star @21000/mo (2.52L > 2.4L): TDS flips on at 10% every month", () => {
  const ns = northStarLandlord(21000);
  assert.ok(ns, "North Star should appear in FY26-27");
  const payable = ns!.monthlyDetails.filter((d) => d.amount > 0);
  assert.equal(payable.length, 12);
  payable.forEach((d) => {
    assert.equal(d.amount, 21000, "schedule recomputed with the new amount");
    assert.ok(
      Math.abs(d.tdsAmount - 2100) < 1e-6,
      `expected 10% (2100) TDS, got ${d.tdsAmount}`,
    );
    assert.ok(Math.abs(d.netAmount - 18900) < 1e-6, "net = amount - TDS");
  });
});

runTest("North Star @20000/mo (exactly 2.4L): still no TDS (threshold is strict)", () => {
  const ns = northStarLandlord(20000);
  assert.equal(ns!.monthlyDetails.some((d) => d.tdsAmount > 0), false);
});

console.log("\nAll schedule/TDS tests passed.");
