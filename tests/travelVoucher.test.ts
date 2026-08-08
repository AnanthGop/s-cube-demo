import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  buildTravelVoucherSnapshots,
  mergeTravelApprovalFlags,
} from "../components/requisitions/travelVoucherUtils.ts";
import type {
  TravelEntry,
  TravelVoucherSnapshot,
} from "../components/requisitions/travelVoucherUtils.ts";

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

const travelRecords = readJson<any[]>(
  "../json_files/Requisitions/travel/records.json",
);
const financialYears = readJson<any[]>("../json_files/admin_fy.json");

const findFy = (snapshots: TravelVoucherSnapshot[], name: string) =>
  snapshots.find((s) => s.financialYearName === name) || null;

// ── buildTravelVoucherSnapshots ─────────────────────────────────────────────
runTest("buildTravelVoucherSnapshots: only auto-posting rows feed the schedule", () => {
  const snapshots = buildTravelVoucherSnapshots(travelRecords, financialYears);
  const fy = findFy(snapshots, "2026-2027");
  assert.ok(fy, "FY 2026-2027 snapshot should exist");
  // TR-001 (John Finance) and TR-002 (Priya Travel) are autoPosting=Y;
  // Consult-A / Consult-B are autoPosting=N and must be excluded.
  const names = fy!.employees.map((e) => e.employeeName).sort();
  assert.deepEqual(names, ["John Finance", "Priya Travel"]);
});

runTest("buildTravelVoucherSnapshots: posts monthly amounts in overlapping months", () => {
  const snapshots = buildTravelVoucherSnapshots(travelRecords, financialYears);
  const fy = findFy(snapshots, "2026-2027")!;
  const john = fy.employees.find((e) => e.employeeName === "John Finance")!;
  // TR-001 spans Apr–Jun 2026 monthly at totalAmount 15000 → 3 posting months.
  assert.equal(john.entryCount, 3);
  const byMonth = new Map(john.monthlyDetails.map((d) => [d.monthKey, d.amount]));
  assert.equal(byMonth.get("2026-04"), 15000);
  assert.equal(byMonth.get("2026-05"), 15000);
  assert.equal(byMonth.get("2026-06"), 15000);
  assert.equal(byMonth.get("2026-07"), 0, "no travel after Jun → July is 0");

  const priya = fy.employees.find((e) => e.employeeName === "Priya Travel")!;
  // TR-002 spans Apr–May 2026 monthly at totalAmount 12000 → 2 posting months.
  assert.equal(priya.entryCount, 2);
  const priyaByMonth = new Map(
    priya.monthlyDetails.map((d) => [d.monthKey, d.amount]),
  );
  assert.equal(priyaByMonth.get("2026-04"), 12000);
  assert.equal(priyaByMonth.get("2026-05"), 12000);
  assert.equal(priyaByMonth.get("2026-06"), 0);
});

runTest("buildTravelVoucherSnapshots: excludes zero-value / inactive entries", () => {
  const entries: TravelEntry[] = [
    {
      id: "Z-1",
      employeeName: "Zero Person",
      postingFrequency: "Monthly",
      travelStartDate: "2026-04-01",
      travelEndDate: "2026-04-30",
      autoPosting: "Y",
      totalAmount: 0,
    },
  ];
  const snapshots = buildTravelVoucherSnapshots(entries, financialYears);
  const fy = findFy(snapshots, "2026-2027")!;
  assert.equal(
    fy.employees.length,
    0,
    "a zero-amount entry produces no schedule rows",
  );
});

// ── mergeTravelApprovalFlags ────────────────────────────────────────────────
const makeSnapshot = (
  approvedFlag?: string,
): TravelVoucherSnapshot => ({
  financialYearId: "FY1",
  financialYearName: "2026-2027",
  startDate: "2026-04-01",
  endDate: "2027-03-31",
  generatedAt: "",
  employees: [
    {
      employeeName: "John Finance",
      entryCount: 1,
      monthlyDetails: [
        {
          monthKey: "2026-04",
          monthLabel: "Apr 2026",
          amount: 15000,
          ...(approvedFlag ? { approved: approvedFlag } : {}),
        },
        { monthKey: "2026-05", monthLabel: "May 2026", amount: 15000 },
      ],
    },
  ],
});

runTest("mergeTravelApprovalFlags: copies flags onto matching month only", () => {
  const computed = [makeSnapshot()];
  const persisted = [makeSnapshot()];
  persisted[0].employees[0].monthlyDetails[0].approved = "Y";
  persisted[0].employees[0].monthlyDetails[0].expenseVoucherCreated = "Y";
  persisted[0].employees[0].monthlyDetails[0].paymentVoucherCreated = "Y";

  const merged = mergeTravelApprovalFlags(computed, persisted);
  const details = merged[0].employees[0].monthlyDetails;
  assert.equal(details[0].approved, "Y");
  assert.equal(details[0].expenseVoucherCreated, "Y");
  assert.equal(details[0].paymentVoucherCreated, "Y");
  // Untouched month keeps no flags.
  assert.equal(details[1].approved, undefined);
  assert.equal(details[1].expenseVoucherCreated, undefined);
});

runTest("mergeTravelApprovalFlags: no persisted flags returns computed unchanged", () => {
  const computed = [makeSnapshot()];
  const merged = mergeTravelApprovalFlags(computed, [makeSnapshot()]);
  assert.equal(merged, computed, "identity when nothing to merge");
});

// ── seed coherence ──────────────────────────────────────────────────────────
runTest("seed: every travel record is requisition-coherent", () => {
  const validStatuses = new Set([
    "Approved",
    "Pending",
    "Rejected",
    "Expense Pending",
  ]);
  travelRecords.forEach((r) => {
    assert.ok(
      String(r.travellerName || "").trim().length > 0,
      `record ${r.id} must have a travellerName`,
    );
    assert.ok(
      validStatuses.has(r.status),
      `record ${r.id} has invalid status "${r.status}"`,
    );
    ["travelAmount", "perDiemAmount", "totalAmount"].forEach((field) => {
      assert.equal(
        typeof r[field],
        "number",
        `record ${r.id} field ${field} must be numeric`,
      );
    });
    assert.ok(
      Number(r.totalAmount) > 0,
      `record ${r.id} must have a positive total`,
    );
  });
});

console.log("All travel voucher tests passed.");
