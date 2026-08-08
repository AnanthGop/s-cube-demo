const clean = (value) => String(value ?? "").trim();

const toAmount = (value, fallback = 0) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

export const buildReviewVoucherPreview = (row, voucherKind) => {
  const normalizedKind = clean(voucherKind).toLowerCase();
  const isExpense = normalizedKind === "expense";
  const voucherNo = clean(
    isExpense ? row?.expenseVoucherNo : row?.paymentVoucherNo,
  );

  if (!voucherNo) return null;

  const amount = toAmount(row?.amount, 0);
  const tdsAmount = toAmount(row?.tdsAmount, 0);
  const netAmount = toAmount(row?.netAmount, amount - tdsAmount);

  return {
    voucherNo,
    voucherType: isExpense ? "Expense Voucher" : "Payment Voucher",
    requestor: clean(row?.requestor) || "-",
    reqId: clean(row?.reqId),
    businessDate: clean(row?.date),
    amount,
    tdsAmount,
    netAmount,
  };
};
