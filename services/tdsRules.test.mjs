import assert from "node:assert/strict";
import {
  buildSingleRuleSeedForFinancialYears,
  validateTdsRuleVersions,
} from "./tdsRules.js";

{
  const seed = buildSingleRuleSeedForFinancialYears([
    { id: 1, name: "2024-2025", startDate: "01/04/2024", endDate: "31/03/2025" },
    { id: 2, name: "2025-2026", startDate: "01/04/2025", endDate: "31/03/2026" },
  ]);

  assert.equal(seed.length, 2);
  assert.deepEqual(seed.map((row) => row.type), [
    "Interest other than Interest on Securities",
    "Interest other than Interest on Securities",
  ]);
  assert.deepEqual(seed.map((row) => row.section), ["194A", "194A"]);
  assert.deepEqual(seed.map((row) => row.rate), [10, 10]);
  assert.deepEqual(seed.map((row) => row.effectiveFrom), ["2024-04-01", "2025-04-01"]);
  assert.deepEqual(seed.map((row) => row.effectiveTo), ["2025-03-31", "2026-03-31"]);
  console.log("PASS seeds one 194A TDS rule per financial year");
}

{
  const result = validateTdsRuleVersions([
    {
      id: 1,
      fy: "2025-2026",
      applicableSource: "all",
      type: "Interest other than Interest on Securities",
      section: "194A",
      rate: 10,
      threshold: 40000,
      effectiveFrom: "2025-04-01",
      effectiveTo: "2025-09-30",
      status: "Inactive",
    },
    {
      id: 2,
      fy: "2025-2026",
      applicableSource: "all",
      type: "Interest other than Interest on Securities",
      section: "194A",
      rate: 12,
      threshold: 50000,
      effectiveFrom: "2025-10-01",
      effectiveTo: "2026-03-31",
      status: "Active",
    },
  ]);

  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
  console.log("PASS accepts non-overlapping 194A rule versions");
}

{
  const result = validateTdsRuleVersions([
    {
      id: 1,
      fy: "2025-2026",
      applicableSource: "all",
      type: "Interest other than Interest on Securities",
      section: "194A",
      rate: 10,
      threshold: 40000,
      effectiveFrom: "2025-04-01",
      effectiveTo: "2025-12-31",
      status: "Active",
    },
    {
      id: 2,
      fy: "2025-2026",
      applicableSource: "all",
      type: "Interest other than Interest on Securities",
      section: "194A",
      rate: 12,
      threshold: 50000,
      effectiveFrom: "2025-10-01",
      effectiveTo: "2026-03-31",
      status: "Active",
    },
  ]);

  assert.equal(result.valid, false);
  assert.match(result.errors[0], /overlap/i);
  console.log("PASS rejects overlapping TDS rule versions");
}
