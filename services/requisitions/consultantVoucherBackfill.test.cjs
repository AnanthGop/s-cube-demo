const assert = require("node:assert/strict");

const {
  buildHistoricalConsultantVoucherNumbers,
  shouldBackfillHistoricalConsultantVoucher,
} = require("./consultantVoucherBackfill.cjs");

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("identifies consultant rows before the cutoff month for historical backfill", () => {
  assert.equal(
    shouldBackfillHistoricalConsultantVoucher({
      scheduleMonth: "2026-03-01",
      cutoffMonth: "2026-04-01",
    }),
    true,
  );

  assert.equal(
    shouldBackfillHistoricalConsultantVoucher({
      scheduleMonth: "2026-04-01",
      cutoffMonth: "2026-04-01",
    }),
    false,
  );
});

runCase("builds stable dummy voucher numbers using the consultant pattern", () => {
  assert.deepEqual(
    buildHistoricalConsultantVoucherNumbers({
      scheduleId: 209,
      scheduleMonth: "2026-03-01",
    }),
    {
      expenseVoucherNo: "EV-202603-209",
      bankPaymentVoucherNo: "PV-202603-209",
    },
  );
});
