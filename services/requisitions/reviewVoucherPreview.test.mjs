import assert from "node:assert/strict";
import { buildReviewVoucherPreview } from "./reviewVoucherPreview.js";

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("builds expense voucher preview details from a review row", () => {
  const preview = buildReviewVoucherPreview(
    {
      reqId: "RNT-202504-146",
      requestor: "Landlord 1",
      date: "08/04/2025",
      amount: 27500,
      tdsAmount: 2750,
      netAmount: 24750,
      expenseVoucherNo: "EV-202504-146",
      paymentVoucherNo: "PV-202504-146",
    },
    "expense",
  );

  assert.deepEqual(preview, {
    voucherNo: "EV-202504-146",
    voucherType: "Expense Voucher",
    requestor: "Landlord 1",
    reqId: "RNT-202504-146",
    businessDate: "08/04/2025",
    amount: 27500,
    tdsAmount: 2750,
    netAmount: 24750,
  });
});

runCase("returns null when a voucher number is missing", () => {
  const preview = buildReviewVoucherPreview(
    {
      reqId: "RNT-202504-146",
      requestor: "Landlord 1",
      date: "08/04/2025",
      amount: 27500,
      tdsAmount: 0,
      netAmount: 27500,
      expenseVoucherNo: "",
    },
    "expense",
  );

  assert.equal(preview, null);
});
