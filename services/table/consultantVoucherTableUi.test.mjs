import assert from "node:assert/strict";
import {
  CONSULTANT_VOUCHER_MONTHLY_COLUMNS,
  getConsultantVoucherStatusLabel,
} from "./consultantVoucherTableUi.js";

{
  assert.deepEqual(
    CONSULTANT_VOUCHER_MONTHLY_COLUMNS.map((column) => column.key),
    [
      "monthLabel",
      "amount",
      "tdsAmount",
      "netAmount",
      "status",
      "expenseVoucherNo",
      "paymentVoucherNo",
    ],
  );
  console.log("PASS uses the rent-style consultant voucher monthly columns");
}

{
  assert.equal(
    CONSULTANT_VOUCHER_MONTHLY_COLUMNS.some(
      (column) =>
        column.key === "lastPeriodAmount" ||
        column.key === "expenseVoucherCreated" ||
        column.key === "paymentVoucherCreated",
    ),
    false,
  );
  console.log("PASS omits consultant-only voucher status columns");
}

{
  assert.equal(getConsultantVoucherStatusLabel({ approved: "Y", amount: 2000 }), "Approved");
  assert.equal(getConsultantVoucherStatusLabel({ approved: "N", amount: 2000 }), "Pending");
  console.log("PASS derives consultant voucher status labels");
}
