const assert = require("node:assert/strict");

const {
  buildFinancialYearOptions,
  buildFinancialYearMonthOptions,
  filterReviewRowsBySelection,
  getDefaultMonthKeyForFinancialYear,
  getFinancialYearLabelForDate,
  getReviewQueueDefaultSelection,
  getResolvedReviewQueueSelection,
  formatMonthKeyLabel,
} = require("./reviewQueueFilters.cjs");

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("derives the April to March financial year label from a date", () => {
  assert.equal(getFinancialYearLabelForDate("2026-04-01"), "2026-2027");
  assert.equal(getFinancialYearLabelForDate("2026-03-31"), "2025-2026");
});

runCase("builds month options in April to March order for a financial year", () => {
  const months = buildFinancialYearMonthOptions("2026-2027");
  assert.equal(months[0].monthKey, "2026-04");
  assert.equal(months[0].label, "Apr 26");
  assert.equal(months[11].monthKey, "2027-03");
  assert.equal(months[11].label, "Mar 27");
});

runCase("builds unique non-empty financial year options for dropdowns", () => {
  const options = buildFinancialYearOptions([
    { fy_label: "2025-2026" },
    { fy_label: "2025-2026" },
    { name: "2026-2027" },
    { label: "2026-2027" },
    { fy_label: " " },
    {},
  ]);

  assert.deepEqual(options, [
    { value: "2025-2026", label: "2025-2026" },
    { value: "2026-2027", label: "2026-2027" },
  ]);
});

runCase("filters review rows by selected financial year and month", () => {
  const filtered = filterReviewRowsBySelection(
    [
      { reqId: "R1", date: "01/04/2026" },
      { reqId: "R2", date: "15/04/2026" },
      { reqId: "R3", date: "01/03/2026" },
    ],
    {
      selectedFinancialYear: "2026-2027",
      selectedMonthKey: "2026-04",
    },
  );

  assert.deepEqual(
    filtered.map((row) => row.reqId),
    ["R1", "R2"],
  );
});

runCase("picks the current open financial year and month as the default selection", () => {
  const selection = getReviewQueueDefaultSelection({
    financialYears: [
      { name: "2025-2026", status: "Open" },
      { name: "2026-2027", status: "Open" },
    ],
    asOfDate: "2026-04-09",
  });

  assert.deepEqual(selection, {
    selectedFinancialYear: "2026-2027",
    selectedMonthKey: "2026-04",
  });
});

runCase("resolves a valid financial year and month when local selection is blank or stale", () => {
  const selection = getResolvedReviewQueueSelection({
    financialYears: [
      { name: "2025-2026", status: "Open" },
      { name: "2026-2027", status: "Open" },
    ],
    selectedFinancialYear: "",
    selectedMonthKey: "",
    asOfDate: "2026-04-09",
  });

  assert.deepEqual(selection, {
    selectedFinancialYear: "2026-2027",
    selectedMonthKey: "2026-04",
  });
});

runCase("defaults the month to the current month inside the selected financial year", () => {
  assert.equal(
    getDefaultMonthKeyForFinancialYear("2026-2027", "2026-04-09"),
    "2026-04",
  );

  assert.equal(
    getDefaultMonthKeyForFinancialYear("2025-2026", "2026-04-09"),
    "2025-04",
  );
});

runCase("formats month keys for picker chips and page headers", () => {
  assert.equal(formatMonthKeyLabel("2026-04", "short"), "Apr 26");
  assert.equal(formatMonthKeyLabel("2026-04", "long"), "April 2026");
});
