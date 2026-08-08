const assert = require("node:assert/strict");

const {
  buildRentScheduleRequisitionSeed,
  isSubmissionVisible,
  transitionBaseWorkflowState,
  validateSubmissionTransition,
} = require("./requisitionFramework.cjs");

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase(
  "builds a rent requisition seed from a recurring schedule row and project locations",
  () => {
    const seed = buildRentScheduleRequisitionSeed({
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
          locations: ["BANGALORE OFFICE", "MYSORE CENTRE"],
        },
      ],
    });

    assert.deepEqual(seed, {
      base: {
        sourceType: "rent",
        sourceRecordId: "501",
        identifier: "25",
        workflowState: "OPEN",
        metadata: {
          scheduleType: "rent",
          sourceScheduleId: 501,
          sourceRentId: 25,
          landlordName: "Landlord 1",
          scheduleMonth: "2026-04-01",
          financialYearLabel: "2026-2027",
        },
      },
      submission: {
        submissionType: "FINAL",
        businessDate: "2026-04-01",
        visibleFromDate: "2026-04-19",
        requestorName: "Landlord 1",
        projectName: "Education Project",
        fundType: "LC",
        grantName: "",
        functionName: "",
        amount: 25000,
        tdsAmount: 2500,
        netAmount: 22500,
        approvalStatus: "PENDING",
        metadata: {
          sourceScheduleId: 501,
          sourceRentId: 25,
          location: "BANGALORE OFFICE",
          financialYearLabel: "2026-2027",
        },
      },
    });
  },
);

runCase("matches project locations when the project view returns a text location column", () => {
  const seed = buildRentScheduleRequisitionSeed({
    scheduleRow: {
      id: 777,
      identifier: "1",
      posting_date: "2026-04-19",
      schedule_month: "2026-04-01",
      amount: "30250",
      tds_amount: "0",
      financial_year_label: "2026-2027",
    },
    rentRow: {
      id: 1,
      landlord_name: "Landlord 1",
      centre: "BANGALORE OFFICE",
      fund_type: "LC",
    },
    projects: [
      {
        project_name: "PROJ 2",
        project_code: "PRJ-002",
        locations: "BANGALORE OFFICE",
      },
    ],
  });

  assert.equal(seed.submission.projectName, "PROJ 2");
});

runCase("submission visibility starts on the visible from date", () => {
  assert.equal(
    isSubmissionVisible({
      visibleFromDate: "2026-04-19",
      asOfDate: "2026-04-18",
    }),
    false,
  );

  assert.equal(
    isSubmissionVisible({
      visibleFromDate: "2026-04-19",
      asOfDate: "2026-04-19",
    }),
    true,
  );
});

runCase("final submission requires an approved predecessor", () => {
  assert.deepEqual(
    validateSubmissionTransition({
      submissionType: "FINAL",
      predecessorSubmission: null,
    }),
    {
      ok: false,
      reason:
        "A FINAL submission requires an approved predecessor submission.",
    },
  );

  assert.deepEqual(
    validateSubmissionTransition({
      submissionType: "FINAL",
      predecessorSubmission: {
        id: 91,
        approvalStatus: "Approved",
      },
    }),
    { ok: true, reason: "" },
  );
});

runCase("travel-like workflow state moves to partially approved after initial approval", () => {
  assert.equal(
    transitionBaseWorkflowState({
      currentState: "OPEN",
      submissionType: "INITIAL",
      approvalStatus: "APPROVED",
    }),
    "PARTIALLY_APPROVED",
  );

  assert.equal(
    transitionBaseWorkflowState({
      currentState: "PARTIALLY_APPROVED",
      submissionType: "FINAL",
      approvalStatus: "APPROVED",
    }),
    "APPROVED",
  );
});
