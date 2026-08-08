const assert = require("node:assert/strict");

const {
  ALLOCATION_OVERRIDE_REASON_REQUIRED,
  ALLOCATION_VALIDATION_ERROR,
  assertValidAllocationLines,
  calculateAutoSplit,
  hasSplitChanged,
  normalizeAllocationLines,
  validateOverrideReason,
} = require("./projectLocationAllocation.cjs");

const runCase = async (name, assertion) => {
  try {
    await assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("normalizes and sorts allocation lines", () => {
  const normalized = normalizeAllocationLines([
    { locationId: "11", allocationPercent: "40" },
    { locationId: 10, allocationPercent: 60 },
  ]);

  assert.deepEqual(normalized, [
    { locationId: 10, allocationPercent: 60 },
    { locationId: 11, allocationPercent: 40 },
  ]);
});

runCase("rejects invalid totals when allocation is not exactly 100", () => {
  assert.throws(
    () =>
      assertValidAllocationLines([
        { locationId: 1, allocationPercent: 70 },
        { locationId: 2, allocationPercent: 20 },
      ]),
    (error) => error.code === ALLOCATION_VALIDATION_ERROR,
  );
});

runCase("calculates auto split and preserves amount total", () => {
  const split = calculateAutoSplit(1000, [
    { locationId: 1, allocationPercent: 33.33 },
    { locationId: 2, allocationPercent: 33.33 },
    { locationId: 3, allocationPercent: 33.34 },
  ]);

  const total = split.reduce((sum, row) => sum + row.allocatedAmount, 0);
  assert.equal(total, 1000);
  assert.equal(split.length, 3);
});

runCase("detects when user-edited split differs from baseline", () => {
  const baseline = [
    { locationId: 1, allocatedAmount: 600 },
    { locationId: 2, allocatedAmount: 400 },
  ];
  const edited = [
    { locationId: 1, allocatedAmount: 550 },
    { locationId: 2, allocatedAmount: 450 },
  ];

  assert.equal(hasSplitChanged({ baseline, edited }), true);
  assert.equal(hasSplitChanged({ baseline, edited: baseline }), false);
});

runCase("requires override reason when user edits split", () => {
  const baseline = [
    { locationId: 1, allocatedAmount: 600 },
    { locationId: 2, allocatedAmount: 400 },
  ];
  const edited = [
    { locationId: 1, allocatedAmount: 550 },
    { locationId: 2, allocatedAmount: 450 },
  ];

  assert.throws(
    () =>
      validateOverrideReason({
        baseline,
        edited,
        overrideReason: "  ",
      }),
    (error) => error.code === ALLOCATION_OVERRIDE_REASON_REQUIRED,
  );
});
