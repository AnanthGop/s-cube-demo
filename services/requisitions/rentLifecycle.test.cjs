const assert = require("node:assert/strict");

const {
  ACTIVE_RENT_STATUS,
  INACTIVE_RENT_STATUS,
  isActiveRentStatus,
  normalizeRentStatus,
} = require("./rentLifecycle.cjs");

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("defaults missing or legacy rent statuses to Active", () => {
  assert.equal(normalizeRentStatus(""), ACTIVE_RENT_STATUS);
  assert.equal(normalizeRentStatus(null), ACTIVE_RENT_STATUS);
  assert.equal(normalizeRentStatus("Hold"), ACTIVE_RENT_STATUS);
  assert.equal(normalizeRentStatus("Approved"), ACTIVE_RENT_STATUS);
});

runCase("keeps Inactive as the only non-active lifecycle status", () => {
  assert.equal(normalizeRentStatus("Inactive"), INACTIVE_RENT_STATUS);
  assert.equal(normalizeRentStatus("inactive"), INACTIVE_RENT_STATUS);
  assert.equal(isActiveRentStatus("Inactive"), false);
  assert.equal(isActiveRentStatus("Active"), true);
});
