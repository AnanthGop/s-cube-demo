export type InvestmentType = "BANKS" | "INSTITUTIONS" | "GOVERNMENT" | "MUTUAL_FUNDS";
export type InterestType = "SIMPLE" | "CUMULATIVE";
export type Frequency = "MONTHLY" | "QUARTERLY" | "HALF_YEARLY" | "ANNUAL" | "MATURITY";
export type FDStatus = "IN_PROGRESS" | "ACTIVE" | "MATURED" | "CLOSED";
export type FDApprovalStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED";

export interface Institution {
  id: number;
  institutionType: InvestmentType;
  institutionName: string;
  branchName: string;
  city?: string;
  tanNumber?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FixedDeposit {
  id: number;
  fdNumber?: string | null;
  investmentType: InvestmentType;
  fundType: string;
  bankName: string;
  bankBranch: string;
  bankTAN?: string;
  startDate: string;
  endDate: string;
  principalAmount: number;
  rateOfInterest: number;
  interestReceivable?: number;
  maturityValue?: number;
  interestType: InterestType;
  frequency: Frequency;
  status: FDStatus;
  approvalStatus?: FDApprovalStatus;
  makerBy?: string;
  makerAt?: string;
  checkerBy?: string;
  checkerAt?: string;
  checkerRemarks?: string;
  closureMode?: "MATURITY" | "PREMATURE";
  closureDate?: string;
  closureAmountReceived?: number;
  closureInterestComponent?: number;
  closureTdsDeducted?: number;
  closurePenaltyAmount?: number;
  closureNotes?: string;
  institutionId?: number;
  attachmentIds?: number[];
  createdAt?: string;
  updatedAt?: string;
}

export interface InterestScheduleRow {
  id: number;
  fdId: number;
  calculationDate: string;
  beginningBalance: number;
  dailyInterest: number;
  endingBalance: number;
  interestEarned: number;
  interestPaid?: number | null;
  tdsAmount?: number | null;
  netInterest?: number | null;
  paymentReceived: boolean;
  interestType: InterestType;
  rowKind?: "OPENING" | "PERIODIC";
  dayNumber: number;
  isPaymentDate: boolean;
}

export interface InvestmentAccrualPayload {
  fdId: number;
  financialYearId: string;
  accruedInterest: number;
  tdsOnAccruedInterest: number;
  netAccruedInterest: number;
}

export interface FinancialReportFdSummaryRow {
  id: number | string;
  financialYearId: string;
  yearLabel: string;
  fdId: number;
  fdNumber: string;
  bankName: string;
  institutionId?: number | null;
  principal: number;
  openingPrincipal: number;
  openingAccruedInterest: number;
  openingTds: number;
  openingNetInterest: number;
  rate: number;
  fundType: string;
  startDate: string;
  endDate: string;
  status: FDStatus | string;
  closureDate?: string;
  gross: number;
  paid: number;
  tds: number;
  net: number;
  accruedInterest: number;
  tdsOnAccruedInterest: number;
  netAccruedInterest: number;
  locked?: boolean;
}

export interface FinancialReportInterestRow {
  id: number | string;
  financialYearId: string;
  yearLabel: string;
  fdId: number;
  fdNumber: string;
  bankName: string;
  fundType: string;
  calculationDate: string;
  gross: number;
  paid: number;
  tds: number;
  net: number;
  received: boolean;
}

export interface FinancialReportFySummaryRow {
  id: number | string;
  financialYearId: string;
  label: string;
  period: string;
  gross: number;
  paid: number;
  tds: number;
  net: number;
  status: string;
}

export interface FinancialReportsData {
  fdSummaryRows: FinancialReportFdSummaryRow[];
  fdInterestRows: FinancialReportInterestRow[];
  fySummaryRows: FinancialReportFySummaryRow[];
}

export const emptyFinancialReportsData = (): FinancialReportsData => ({
  fdSummaryRows: [],
  fdInterestRows: [],
  fySummaryRows: [],
});

export const INVESTMENT_TYPE_LABEL: Record<InvestmentType, string> = {
  BANKS: "Deposits with Banks",
  INSTITUTIONS: "Deposit with Other Institutions",
  GOVERNMENT: "Government Securities",
  MUTUAL_FUNDS: "Mutual Funds",
};

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  HALF_YEARLY: "Half-Yearly",
  ANNUAL: "Annual",
  MATURITY: "At Maturity",
};

export const INTEREST_TYPE_LABEL: Record<InterestType, string> = {
  SIMPLE: "Simple",
  CUMULATIVE: "Cumulative",
};

export const FD_STATUS_LABEL: Record<FDStatus, string> = {
  IN_PROGRESS: "In Progress",
  ACTIVE: "Active",
  MATURED: "Matured",
  CLOSED: "Closed",
};

export const FD_APPROVAL_STATUS_LABEL: Record<FDApprovalStatus, string> = {
  PENDING_APPROVAL: "Pending Approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};
