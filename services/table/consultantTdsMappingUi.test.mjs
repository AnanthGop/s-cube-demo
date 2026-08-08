import assert from "node:assert/strict";
import { buildConsultantTdsMappingPayload } from "./consultantTdsMappingUi.js";

{
  const result = buildConsultantTdsMappingPayload({
    selectedRule: {
      id: 103,
      fy: "2025-2026",
      type: "Fees for Professional Services",
      section: "194J",
      rate: 10,
    },
    selectedFinancialYear: {
      id: 2,
      name: "2025-2026",
    },
    existingMappings: [
      {
        financialYearId: 1,
        financialYearLabel: "2024-2025",
        tdsMasterId: 3,
        accountName: "Old TDS",
      },
    ],
    appliedOn: "10/04/2026",
  });

  assert.deepEqual(result, [
    {
      financialYearId: 2,
      financialYearLabel: "2025-2026",
      tdsMasterId: 103,
      accountName: "TDS Account (194J)",
      type: "Fees for Professional Services",
      section: "194J",
      rate: 10,
      appliedOn: "10/04/2026",
    },
    {
      financialYearId: 1,
      financialYearLabel: "2024-2025",
      tdsMasterId: 3,
      accountName: "Old TDS",
    },
  ]);
  console.log("PASS builds consultant TDS payload with financial year and rule ids");
}

{
  const result = buildConsultantTdsMappingPayload({
    selectedRule: null,
    selectedFinancialYear: { id: 2, name: "2025-2026" },
    existingMappings: [],
    appliedOn: "10/04/2026",
  });
  assert.equal(result, null);
  console.log("PASS returns null when consultant TDS rule is missing");
}
