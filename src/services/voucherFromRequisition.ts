/**
 * Build a canonical voucher from an approved requisition (a `review_approve`
 * row). This is the bridge that makes the SAME figures shown in the approval
 * queue flow into the voucher ledgers — so party/amount stay consistent across
 * capture -> approval -> payment -> Receipts & Payments.
 */

import type { CanonicalVoucher, VoucherType } from "../types/voucher";

/** A row as stored in `Requisitions/review_approve`. */
export interface ReviewApproveRow {
  sourceType: string;
  reqId: string;
  date: string; // DD/MM/YYYY
  requestor: string;
  project: string;
  fund: string;
  grant: string;
  functionName: string;
  amount: number;
  lcFcra: string;
  status: string;
  expenseVoucherCreated?: string;
  paymentVoucherCreated?: string;
  expId?: string;
  pvId?: string;
  expenseAmount?: number;
  attachments?: string[];
  [key: string]: any;
}

/**
 * Map a requisition source type to the ledger/nature used to bucket the payment
 * in the Receipts & Payments statement. Labels intentionally match the R&P
 * payment line labels.
 */
const LEDGER_BY_SOURCE: Record<string, string> = {
  Consultant: "Professional Fees",
  Rent: "Rent and Utilities",
  Travel: "Travel and Conveyance",
};

export const ledgerAccountForSource = (sourceType: string): string =>
  LEDGER_BY_SOURCE[sourceType] || "Other Payments";

/** The payable/cash amount carried by a review row. */
export const reviewRowAmount = (row: ReviewApproveRow): number =>
  Number(row.expenseAmount ?? row.amount) || 0;

export const buildVoucherFromReviewRow = (
  row: ReviewApproveRow,
  voucherType: VoucherType,
  id: string,
  linkedExpVoucherId?: string,
): CanonicalVoucher => {
  const amount = reviewRowAmount(row);
  return {
    id,
    voucherType,
    sourceType: (row.sourceType as CanonicalVoucher["sourceType"]) || "Manual",
    linkedReqId: row.reqId,
    linkedExpVoucherId,
    voucherDate: row.date || "",
    location: "",
    partyName: row.requestor || "",
    fundType: row.fund || "",
    expenseType: "Expenses",
    ledgerAccount: ledgerAccountForSource(row.sourceType),
    invoiceNo: "",
    invoiceDate: "",
    amountBeforeGST: amount,
    gstAmount: 0,
    totalInvoiceAmount: amount,
    tdsAmount: 0,
    netAmountPayable: amount,
    narration: `Being ${row.sourceType} expense for ${row.requestor} (${row.project})`,
    status: voucherType === "Bank" ? "Paid" : "Approved",
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
  };
};
