import assert from "node:assert/strict";
import {
  CONSULTANT_COLUMNS,
  CONSULTANT_DEFAULT_VISIBLE_KEYS,
  getConsultantColumnValue,
} from "./consultantTableUi.js";

{
  assert.equal(
    CONSULTANT_COLUMNS.some((column) => column.key === "bankDetails"),
    false,
  );
  assert.deepEqual(
    CONSULTANT_COLUMNS.filter((column) =>
      [
        "bankAccountName",
        "bankAccountNumber",
        "bankName",
        "ifscCode",
        "branchName",
      ].includes(column.key),
    ).map((column) => column.key),
    [
      "bankAccountName",
      "bankAccountNumber",
      "bankName",
      "ifscCode",
      "branchName",
    ],
  );
  console.log("PASS defines individual consultant bank columns");
}

{
  const entry = {
    bankDetails:
      "Account Name: Jane Doe | Account Number: 123456789 | Bank Name: HDFC Bank | IFSC Code: HDFC0001234 | Branch: Bengaluru",
    grossAmount: 10000,
    gstPercent: 18,
    gstAmount: 1800,
    totalAmount: 11800,
    autoPosting: "Y",
    autoPostingDate: "5",
  };

  assert.equal(
    getConsultantColumnValue(entry, "bankAccountName", "TDS", 10),
    "Jane Doe",
  );
  assert.equal(
    getConsultantColumnValue(entry, "bankAccountNumber", "TDS", 10),
    "123456789",
  );
  assert.equal(
    getConsultantColumnValue(entry, "bankName", "TDS", 10),
    "HDFC Bank",
  );
  assert.equal(
    getConsultantColumnValue(entry, "ifscCode", "TDS", 10),
    "HDFC0001234",
  );
  assert.equal(
    getConsultantColumnValue(entry, "branchName", "TDS", 10),
    "Bengaluru",
  );
  console.log("PASS splits consultant bank details into separate values");
}

{
  const entry = { bankDetails: "", grossAmount: 0, autoPosting: "N" };

  assert.equal(
    getConsultantColumnValue(entry, "bankAccountName", "TDS", 0),
    "",
  );
  assert.equal(
    getConsultantColumnValue(entry, "branchName", "TDS", 0),
    "",
  );
  console.log("PASS falls back cleanly when consultant bank details are empty");
}

{
  assert.deepEqual(CONSULTANT_DEFAULT_VISIBLE_KEYS, [
    "vendorName",
    "location",
    "consultantType",
    "postingFrequency",
    "fundType",
    "panNo",
    "agreementStartDate",
    "agreementEndDate",
    "autoPosting",
    "autoPostingDate",
    "grossAmount",
    "tdsPercentDisplay",
    "tdsAmountDisplay",
    "status",
  ]);
  assert.equal(
    CONSULTANT_DEFAULT_VISIBLE_KEYS.includes("bankAccountNumber"),
    false,
  );
  assert.equal(
    CONSULTANT_DEFAULT_VISIBLE_KEYS.includes("address"),
    false,
  );
  console.log("PASS chooses a focused consultant master default column set");
}

{
  const entry = {
    consultantType: "Retainer",
    status: "Active",
  };
  assert.equal(
    getConsultantColumnValue(entry, "consultantType", "TDS", 0),
    "Retainer",
  );
  assert.equal(
    getConsultantColumnValue(entry, "status", "TDS", 0),
    "Active",
  );
  console.log("PASS resolves consultant type and status table values");
}
