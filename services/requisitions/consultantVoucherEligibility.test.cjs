const assert = require("node:assert/strict");

const {
  buildConsultantVoucherEligibilityFlags,
} = require("./consultantVoucherEligibility.cjs");

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("marks active auto-posting consultants as voucher eligible like rent activeForJV", () => {
  assert.deepEqual(
    buildConsultantVoucherEligibilityFlags({
      auto_posting: "Y",
      status: "Active",
    }),
    {
      activeForJV: "Y",
      voucherEligible: "Y",
    },
  );
});

runCase("marks inactive or non-auto-posting consultants as not voucher eligible", () => {
  assert.deepEqual(
    buildConsultantVoucherEligibilityFlags({
      auto_posting: "N",
      status: "Active",
    }),
    {
      activeForJV: "N",
      voucherEligible: "N",
    },
  );

  assert.deepEqual(
    buildConsultantVoucherEligibilityFlags({
      auto_posting: "Y",
      status: "Inactive",
    }),
    {
      activeForJV: "N",
      voucherEligible: "N",
    },
  );
});
