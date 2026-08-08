const emptyBankParts = () => ({
  accountName: "",
  accountNumber: "",
  bankName: "",
  ifscCode: "",
  branchName: "",
});

const parseConsultantBankDetails = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return emptyBankParts();

  const parts = emptyBankParts();
  raw
    .split("|")
    .map((segment) => segment.trim())
    .forEach((segment) => {
      const normalized = segment.toLowerCase();
      const cleanValue = segment.includes(":")
        ? segment.split(":").slice(1).join(":").trim()
        : segment.trim();

      if (normalized.includes("account name")) {
        parts.accountName = cleanValue;
        return;
      }
      if (normalized.includes("account number") || normalized.includes("a/c no")) {
        parts.accountNumber = cleanValue;
        return;
      }
      if (normalized.includes("bank name") || normalized.startsWith("bank")) {
        parts.bankName = cleanValue;
        return;
      }
      if (normalized.includes("ifsc")) {
        parts.ifscCode = cleanValue;
        return;
      }
      if (normalized.includes("branch")) {
        parts.branchName = cleanValue;
      }
    });

  return parts;
};

export const CONSULTANT_COLUMNS = [
  { key: "vendorName", label: "Vendor/Consultant Name" },
  { key: "location", label: "Location" },
  { key: "consultantType", label: "Consultant Type" },
  { key: "postingFrequency", label: "Posting Frequency" },
  { key: "fundType", label: "Fund Type" },
  { key: "panNo", label: "PAN no" },
  { key: "bankAccountName", label: "Account Holder Name" },
  { key: "bankAccountNumber", label: "Account Number" },
  { key: "bankName", label: "Bank Name" },
  { key: "ifscCode", label: "IFSC Code" },
  { key: "branchName", label: "Branch Name" },
  { key: "email", label: "Email" },
  { key: "contactNumber", label: "Contact Number" },
  { key: "address", label: "Address" },
  { key: "agreementStartDate", label: "Agreement Start Date" },
  { key: "agreementEndDate", label: "Agreement End Date" },
  { key: "autoPosting", label: "Automatic Posting as per Frequency" },
  { key: "autoPostingDate", label: "Automatic Posting Date If Yes" },
  { key: "attachments", label: "Attachments" },
  { key: "grossAmount", label: "Agreement Gross Amount (without GST)" },
  { key: "gstPercent", label: "GST %" },
  { key: "gstAmount", label: "GST Amount" },
  { key: "totalAmount", label: "Total Agreement Amount" },
  { key: "tdsAccountName", label: "TDS Account" },
  { key: "tdsPercentDisplay", label: "TDS %" },
  { key: "tdsAmountDisplay", label: "TDS Amount" },
  { key: "status", label: "Status" },
];

export const CONSULTANT_DEFAULT_VISIBLE_KEYS = [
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
];
export const CONSULTANT_LOCKED_VISIBLE_KEYS = ["vendorName"];

export const getConsultantColumnValue = (
  entry,
  columnKey,
  mappedTdsAccountName,
  mappedTdsPercent,
) => {
  const bankParts = parseConsultantBankDetails(entry?.bankDetails);

  switch (columnKey) {
    case "vendorName":
      return entry?.vendorName || "";
    case "location":
      return entry?.location || "";
    case "consultantType":
      return entry?.consultantType || "";
    case "postingFrequency":
      return entry?.postingFrequency || "";
    case "fundType":
      return entry?.fundType || "LC";
    case "panNo":
      return entry?.panNo || "";
    case "bankAccountName":
      return bankParts.accountName;
    case "bankAccountNumber":
      return bankParts.accountNumber;
    case "bankName":
      return bankParts.bankName;
    case "ifscCode":
      return bankParts.ifscCode;
    case "branchName":
      return bankParts.branchName;
    case "email":
      return entry?.email || "";
    case "contactNumber":
      return entry?.contactNumber || "";
    case "address":
      return entry?.address || "";
    case "agreementStartDate":
      return entry?.agreementStartDate || "";
    case "agreementEndDate":
      return entry?.agreementEndDate || "";
    case "autoPosting":
      return entry?.autoPosting === "Y" ? "Yes" : "No";
    case "autoPostingDate":
      return entry?.autoPostingDate || "";
    case "attachments":
      return entry?.attachments || "";
    case "grossAmount":
      return Number(entry?.grossAmount) || 0;
    case "gstPercent":
      return Number(entry?.gstPercent) || 0;
    case "gstAmount":
      return Number(entry?.gstAmount) || 0;
    case "totalAmount":
      return Number(entry?.totalAmount) || 0;
    case "tdsAccountName":
      return mappedTdsAccountName;
    case "tdsPercentDisplay":
      return mappedTdsPercent > 0 ? `${mappedTdsPercent}%` : "-";
    case "tdsAmountDisplay":
      return mappedTdsPercent > 0
        ? ((Number(entry?.grossAmount) || 0) * mappedTdsPercent) / 100
        : "-";
    case "status":
      return entry?.status || "Active";
    default:
      return "";
  }
};
