export const CONSULTANT_VOUCHER_MONTHLY_COLUMNS = [
  { key: "monthLabel", label: "Month" },
  { key: "amount", label: "Amount" },
  { key: "tdsAmount", label: "TDS" },
  { key: "netAmount", label: "Net Amount after TDS" },
  { key: "status", label: "Status" },
  { key: "expenseVoucherNo", label: "Expense Voucher" },
  { key: "paymentVoucherNo", label: "Payment Voucher" },
];

export const getConsultantVoucherStatusLabel = (row) =>
  row?.approved === "Y" && Number(row?.amount || 0) > 0 ? "Approved" : "Pending";
