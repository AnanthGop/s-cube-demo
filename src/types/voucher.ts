/**
 * Canonical voucher model shared across the expense/bank voucher lifecycle:
 * capture (CreateVoucher) -> approval (ApproveExpense/PaymentVoucherPage) ->
 * payment (CashFlowPage) -> Receipts & Payments report.
 *
 * One shape backs both ledgers (`ExpenseVoucher/create`, `BankVoucher/create`).
 * The accounting fields mirror the original `VoucherEntry`; the linkage and
 * lifecycle fields are optional so manually-captured rows and
 * requisition-generated rows both satisfy the type.
 */

export type VoucherType = "Expense" | "Bank";

export type VoucherSourceType = "Consultant" | "Rent" | "Travel" | "Manual";

/** Lifecycle status of a voucher row. */
export type VoucherStatus =
  | "Captured"
  | "Pending Review"
  | "Approved"
  | "Paid"
  | "Rejected";

export interface CanonicalVoucher {
  // ── identity ──
  id: string;
  /** Which ledger this row belongs to. */
  voucherType?: VoucherType;

  // ── linkage to the approval queue / requisition ──
  /** How the voucher originated. "Manual" = entered directly in CreateVoucher. */
  sourceType?: VoucherSourceType;
  /** The requisition (review_approve row) this voucher was created from. */
  linkedReqId?: string;
  /** On a Bank/Payment voucher: the expense voucher id it pays. */
  linkedExpVoucherId?: string;

  // ── accounting detail (mirrors the original VoucherEntry) ──
  voucherDate: string; // DD/MM/YYYY (single canonical format)
  location: string;
  /** Unified party identity (was partyName | payee | requestor). */
  partyName: string;
  fundType: string; // e.g. "Local Funds" | "FCRA Funds"
  expenseType: string;
  /** Drives the Receipts & Payments payment bucket. */
  ledgerAccount: string;
  invoiceNo: string;
  invoiceDate: string;
  amountBeforeGST: number;
  gstAmount: number;
  totalInvoiceAmount: number;
  tdsAmount: number;
  /** The cash amount that hits payments / cash flow. */
  netAmountPayable: number;
  narration: string;

  // ── lifecycle ──
  status?: VoucherStatus | string;
  attachments?: string[];
}

/** Persistence keys for the canonical voucher ledgers + approval queue. */
export const VOUCHER_KEYS = {
  expenseLedger: "ExpenseVoucher/create",
  bankLedger: "BankVoucher/create",
  approvalQueue: "Requisitions/review_approve",
} as const;
