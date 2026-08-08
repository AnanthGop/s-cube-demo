const assert = require("node:assert/strict");

const {
  buildVisibleRentReviewQuery,
  buildRentRequisitionUpsertPayload,
  buildRentReviewRow,
} = require("./rentRequisitions.cjs");

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("builds a FINAL rent requisition payload with a stable req id", () => {
  const payload = buildRentRequisitionUpsertPayload({
    scheduleRow: {
      id: 501,
      identifier: "25",
      posting_date: "2026-04-19",
      schedule_month: "2026-04-01",
      amount: "25000",
      tds_amount: "2500",
      financial_year_label: "2026-2027",
    },
    rentRow: {
      id: 25,
      landlord_name: "Landlord 1",
      centre: "BANGALORE OFFICE",
      fund_type: "LC",
    },
    projects: [
      {
        project_name: "Education Project",
        project_code: "PRJ-01",
        locations: ["BANGALORE OFFICE"],
      },
    ],
  });

  assert.equal(payload.reqId, "RNT-202604-501");
  assert.equal(payload.submission.submissionType, "FINAL");
  assert.equal(payload.submission.fundType, "LC");
  assert.equal(payload.submission.projectName, "Education Project");
});

runCase("maps a persisted rent requisition into the review requisition row shape", () => {
  const row = buildRentReviewRow({
    req_id: "RNT-202604-501",
    business_date: "2026-04-19",
    requestor_name: "Landlord 1",
    project_name: "Education Project",
    fund_type: "LC",
    grant_name: "",
    function_name: "",
    amount: "25000",
    approval_status: "PENDING",
    expense_voucher_no: "",
    bank_payment_voucher_no: "PV-202604-501",
  });

  assert.deepEqual(row, {
    sourceType: "Rent",
    reqId: "RNT-202604-501",
    date: "19/04/2026",
    requestor: "Landlord 1",
    project: "Education Project",
    fund: "LC",
    grant: "-",
    functionName: "-",
    amount: 25000,
    tdsAmount: 0,
    netAmount: 25000,
    lcFcra: "LC",
    status: "Pending",
    expenseVoucherCreated: "-",
    paymentVoucherCreated: "Y",
    expenseVoucherNo: "",
    paymentVoucherNo: "PV-202604-501",
    attachments: [],
  });
});

runCase("builds the review queue query to include only active live rent schedules", () => {
  const query = buildVisibleRentReviewQuery();

  assert.match(query, /FROM requisition_base rb/i);
  assert.match(query, /JOIN LATERAL\s*\(\s*SELECT \*\s*FROM requisition_submission/i);
  assert.match(query, /JOIN recurring_schedules rs/i);
  assert.match(query, /JOIN vw_rent_master rm/i);
  assert.match(query, /LEFT JOIN LATERAL/i);
  assert.match(query, /LOWER\(COALESCE\(rm\.status,\s*'active'\)\)\s*=\s*'active'/i);
  assert.match(query, /COALESCE\(project_match\.project_name,\s*''\)\s+AS project_name/i);
  assert.match(query, /COALESCE\(NULLIF\(TRIM\(rm\.fund_type\),\s*''\),\s*''\)\s+AS fund_type/i);
  assert.match(query, /TO_CHAR\(rs\.posting_date,\s*'YYYY-MM-DD'\)\s+AS business_date/i);
});
