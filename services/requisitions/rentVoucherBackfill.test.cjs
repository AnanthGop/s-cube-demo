const assert = require("node:assert/strict");

const {
  buildHistoricalRentVoucherNumbers,
  shouldBackfillHistoricalRentVoucher,
} = require("./rentVoucherBackfill.cjs");

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("identifies rent rows before the cutoff month for historical backfill", () => {
  assert.equal(
    shouldBackfillHistoricalRentVoucher({
      scheduleMonth: "2026-03-01",
      cutoffMonth: "2026-04-01",
    }),
    true,
  );

  assert.equal(
    shouldBackfillHistoricalRentVoucher({
      scheduleMonth: "2026-04-01",
      cutoffMonth: "2026-04-01",
    }),
    false,
  );
});

runCase("builds stable dummy voucher numbers using the existing rent pattern", () => {
  assert.deepEqual(
    buildHistoricalRentVoucherNumbers({
      scheduleId: 130,
      scheduleMonth: "2026-02-01",
    }),
    {
      expenseVoucherNo: "EV-202602-130",
      bankPaymentVoucherNo: "PV-202602-130",
    },
  );
});
