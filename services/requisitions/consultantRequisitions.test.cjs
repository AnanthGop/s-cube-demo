const assert = require("node:assert/strict");

const {
  buildConsultantDraftRow,
  buildConsultantRequisitionUpsertPayload,
  buildConsultantReviewRow,
  buildVisibleConsultantDraftQuery,
  buildVisibleConsultantReviewQuery,
} = require("./consultantRequisitions.cjs");

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("builds a consultant draft requisition payload with a stable req id", () => {
  const payload = buildConsultantRequisitionUpsertPayload({
    scheduleRow: {
      id: 601,
      identifier: "51",
      posting_date: "2026-04-19",
      schedule_month: "2026-04-01",
      amount: "25000",
      tds_amount: "2500",
      financial_year_label: "2026-2027",
      approval_status: "PENDING",
    },
    consultantRow: {
      id: 51,
      vendor_name: "Consultant 1",
      location_name: "DELHI",
      fund_type: "LC",
    },
    projects: [
      {
        project_name: "Health Project",
        project_code: "PRJ-02",
        locations: ["DELHI"],
      },
    ],
  });

  assert.equal(payload.reqId, "CON-202604-601");
  assert.equal(payload.submission.submissionType, "STANDARD");
  assert.equal(payload.submission.approvalStatus, "DRAFT");
  assert.equal(payload.submission.projectName, "Health Project");
  assert.equal(payload.submission.amount, 25000);
  assert.equal(payload.submission.tdsAmount, 2500);
});

runCase("marks consultant submission approved when the schedule row is already approved", () => {
  const payload = buildConsultantRequisitionUpsertPayload({
    scheduleRow: {
      id: 701,
      identifier: "88",
      posting_date: "2026-03-15",
      schedule_month: "2026-03-01",
      amount: "18000",
      tds_amount: "1800",
      approval_status: "Approved",
      approved_at: "2026-03-16T10:30:00.000Z",
      approved_by: "Finance Team",
    },
    consultantRow: {
      id: 88,
      vendor_name: "Consultant Legacy",
      location_name: "DELHI",
      fund_type: "LC",
    },
  });

  assert.equal(payload.reqId, "CON-202603-701");
  assert.equal(payload.submission.approvalStatus, "APPROVED");
  assert.equal(payload.submission.approvedBy, "Finance Team");
  assert.equal(payload.submission.approvedAt, "2026-03-16");
});

runCase("maps a consultant draft requisition row with remarks and attachments", () => {
  const row = buildConsultantDraftRow({
    req_id: "CON-202604-601",
    business_date: "2026-04-01",
    posting_date: "2026-04-19",
    requestor_name: "Consultant 1",
    project_name: "Health Project",
    function_name: "",
    fund_type: "LC",
    amount: "25000",
    tds_amount: "2500",
    approval_status: "DRAFT",
    remarks: "Awaiting monthly note",
    attachments: ["invoice-apr.pdf", "contract.pdf"],
  });

  assert.deepEqual(row, {
    scheduleId: "",
    reqId: "CON-202604-601",
    date: "01/04/2026",
    postingDate: "19/04/2026",
    requestor: "Consultant 1",
    project: "Health Project",
    functionName: "-",
    fund: "LC",
    amount: 25000,
    tdsAmount: 2500,
    netAmount: 22500,
    status: "Draft",
    remarks: "Awaiting monthly note",
    attachments: ["invoice-apr.pdf", "contract.pdf"],
  });
});

runCase("maps a submitted consultant requisition into the review row shape", () => {
  const row = buildConsultantReviewRow({
    req_id: "CON-202604-601",
    business_date: "2026-04-19",
    requestor_name: "Consultant 1",
    project_name: "Health Project",
    fund_type: "LC",
    function_name: "",
    amount: "25000",
    tds_amount: "2500",
    approval_status: "PENDING",
    expense_voucher_no: "",
    bank_payment_voucher_no: "PV-202604-601",
    attachments: ["invoice-apr.pdf"],
  });

  assert.deepEqual(row, {
    sourceType: "Consultant",
    reqId: "CON-202604-601",
    date: "19/04/2026",
    requestor: "Consultant 1",
    project: "Health Project",
    fund: "LC",
    grant: "-",
    functionName: "-",
    amount: 25000,
    tdsAmount: 2500,
    netAmount: 22500,
    lcFcra: "LC",
    status: "Pending",
    expenseVoucherCreated: "-",
    paymentVoucherCreated: "Y",
    expenseVoucherNo: "",
    paymentVoucherNo: "PV-202604-601",
    attachments: ["invoice-apr.pdf"],
  });
});

runCase("builds the consultant review queue query to exclude drafts", () => {
  const query = buildVisibleConsultantReviewQuery();

  assert.match(query, /FROM requisition_base rb/i);
  assert.match(query, /JOIN recurring_schedules rs/i);
  assert.match(query, /JOIN vw_consultant_master cm/i);
  assert.match(query, /rb\.source_type = 'consultant'/i);
  assert.match(query, /rs\.schedule_type = 'consultant'/i);
  assert.match(query, /rsub\.approval_status <> 'DRAFT'/i);
  assert.match(query, /LOWER\(COALESCE\(cm\.status,\s*'active'\)\)\s*=\s*'active'/i);
});

runCase("builds the consultant draft query to show only due rows without vouchers", () => {
  const query = buildVisibleConsultantDraftQuery();

  assert.match(query, /rsub\.approval_status = 'DRAFT'/i);
  assert.match(
    query,
    /rs\.schedule_month >= DATE_TRUNC\('month', NOW\(\) AT TIME ZONE 'Asia\/Kolkata'\)::DATE/i,
  );
  assert.match(
    query,
    /rs\.posting_date <= \(NOW\(\) AT TIME ZONE 'Asia\/Kolkata'\)::DATE/i,
  );
  assert.match(
    query,
    /COALESCE\(NULLIF\(TRIM\(rs\.expense_voucher_no\), ''\), NULL\) IS NULL/i,
  );
  assert.match(
    query,
    /COALESCE\(NULLIF\(TRIM\(rs\.bank_payment_voucher_no\), ''\), NULL\) IS NULL/i,
  );
});
