/**
 * Provider-agnostic extraction helpers shared by the OpenAI / Claude (/ Ollama)
 * PDF extractors. Schemas, coercion, tolerant JSON parsing, and prompt builders
 * live here so every provider returns the exact shape the frontend expects.
 *
 * The consultant schema mirrors server.ollama.cjs's EMPTY_SCHEMA_RESULT (the 17
 * keys ConsultantReqPage spreads); the grant schema mirrors the 10 keys
 * AddGrantPage spreads (from pdf-reader.js).
 */

// ── Schemas (default shape = all null) ───────────────────────────────────────
const CONSULTANT_SCHEMA_RESULT = {
  vendorName: null,
  location: null,
  postingFrequency: null,
  panNo: null,
  bankDetails: null,
  email: null,
  contactNumber: null,
  address: null,
  agreementSignedBy: null,
  budgetCode: null,
  agreementStartDate: null,
  agreementEndDate: null,
  autoPosting: null,
  autoPostingDate: null,
  grossAmount: null,
  gstPercent: null,
  tdsRuleName: null,
};

const GRANT_SCHEMA_RESULT = {
  nameOfGrantor: null,
  code: null,
  periodStart: null,
  periodEnd: null,
  approvedGrantAmount: null,
  grantReceivedTillDate: null,
  fucFrequency: null,
  projectReportFrequency: null,
  auditedFUC: null,
  status: null,
};

// ── Coercion ────────────────────────────────────────────────────────────────
const coerceStringOrNull = (v) => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s.length > 0 ? s : null;
};

const coerceNumberOrNull = (v) => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(String(v).replace(/[,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

const coerceYNorNull = (v) => {
  const s = coerceStringOrNull(v);
  if (!s) return null;
  const u = s.toUpperCase();
  if (u === "Y" || u === "YES") return "Y";
  if (u === "N" || u === "NO") return "N";
  return s;
};

// ── Normalizers (guarantee the exact client contract) ────────────────────────
const normalizeConsultantData = (raw) => {
  const normalized = {
    ...CONSULTANT_SCHEMA_RESULT,
    vendorName: coerceStringOrNull(raw?.vendorName),
    location: coerceStringOrNull(raw?.location),
    postingFrequency: coerceStringOrNull(raw?.postingFrequency),
    panNo: coerceStringOrNull(raw?.panNo),
    bankDetails: coerceStringOrNull(raw?.bankDetails),
    email: coerceStringOrNull(raw?.email),
    contactNumber: coerceStringOrNull(raw?.contactNumber),
    address: coerceStringOrNull(raw?.address),
    agreementSignedBy: coerceStringOrNull(raw?.agreementSignedBy),
    budgetCode: coerceStringOrNull(raw?.budgetCode),
    agreementStartDate: coerceStringOrNull(raw?.agreementStartDate),
    agreementEndDate: coerceStringOrNull(raw?.agreementEndDate),
    autoPosting: coerceYNorNull(raw?.autoPosting),
    autoPostingDate: coerceStringOrNull(raw?.autoPostingDate),
    grossAmount: coerceNumberOrNull(raw?.grossAmount),
    gstPercent: coerceNumberOrNull(raw?.gstPercent),
    tdsRuleName: coerceStringOrNull(raw?.tdsRuleName),
  };
  return normalized;
};

const normalizeGrantData = (raw) => ({
  ...GRANT_SCHEMA_RESULT,
  nameOfGrantor: coerceStringOrNull(raw?.nameOfGrantor),
  code: coerceStringOrNull(raw?.code),
  periodStart: coerceStringOrNull(raw?.periodStart),
  periodEnd: coerceStringOrNull(raw?.periodEnd),
  approvedGrantAmount: coerceNumberOrNull(raw?.approvedGrantAmount),
  grantReceivedTillDate: coerceNumberOrNull(raw?.grantReceivedTillDate),
  fucFrequency: coerceStringOrNull(raw?.fucFrequency),
  projectReportFrequency: coerceStringOrNull(raw?.projectReportFrequency),
  auditedFUC: coerceYNorNull(raw?.auditedFUC),
  status: coerceStringOrNull(raw?.status),
});

// ── Tolerant JSON parse (handles stray text around the JSON object) ──────────
const parseModelJson = (text) => {
  if (!text || typeof text !== "string") return {};
  try {
    return JSON.parse(text);
  } catch (_err) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch (_err2) {
        return {};
      }
    }
  }
  return {};
};

// ── Prompts / instructions ───────────────────────────────────────────────────
const consultantInstruction = [
  "Extract consultant agreement details from the attached document.",
  "Return ONLY a strict JSON object with exactly these keys:",
  JSON.stringify(Object.keys(CONSULTANT_SCHEMA_RESULT)),
  "Rules:",
  "- Use YYYY-MM-DD for dates when possible.",
  "- Use Y or N for autoPosting when inferable, else null.",
  "- Use a number (no currency symbols) for grossAmount and gstPercent.",
  "- Indian numbering: amounts may use lakh/crore grouping like \"2,50,00,000\", or words like \"Two Crore Fifty Lakh\". Remove commas and currency symbols and keep the exact digits: \"2,50,00,000\" -> 25000000, \"75,00,000\" -> 7500000 (1 crore = 10000000, 1 lakh = 100000). Do not rescale or drop digits.",
  "- Use null for any missing value.",
  "- Do not include any text, notes, or code fences outside the JSON object.",
].join("\n");

const grantInstruction = [
  "Extract grant / MOU details from the attached document.",
  "Return ONLY a strict JSON object with exactly these keys:",
  JSON.stringify(Object.keys(GRANT_SCHEMA_RESULT)),
  "Rules:",
  "- Use YYYY-MM-DD for periodStart and periodEnd when possible.",
  "- Use numbers (no currency symbols) for approvedGrantAmount and grantReceivedTillDate.",
  "- Indian numbering: amounts may use lakh/crore grouping like \"2,50,00,000\", or words like \"Two Crore Fifty Lakh\". Remove commas and currency symbols and keep the exact digits: \"2,50,00,000\" -> 25000000, \"75,00,000\" -> 7500000 (1 crore = 10000000, 1 lakh = 100000). Do not rescale or drop digits.",
  "- fucFrequency / projectReportFrequency: Monthly, Quarterly, Half-Yearly, or Annual.",
  "- auditedFUC: Y or N.",
  "- status: Active, Inactive, or Pending.",
  "- Use null for any missing value.",
  "- Do not include any text, notes, or code fences outside the JSON object.",
].join("\n");

const buildConsultantPrompt = (documentText) =>
  `${consultantInstruction}\n\nDOCUMENT TEXT:\n${documentText}`;

const buildGrantPrompt = (documentText) =>
  `${grantInstruction}\n\nDOCUMENT TEXT:\n${documentText}`;

module.exports = {
  CONSULTANT_SCHEMA_RESULT,
  GRANT_SCHEMA_RESULT,
  normalizeConsultantData,
  normalizeGrantData,
  parseModelJson,
  consultantInstruction,
  grantInstruction,
  buildConsultantPrompt,
  buildGrantPrompt,
};
