const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const normalizeTan = (value) => String(value || "").trim().toUpperCase();

const latestCompletedBatchIds = (headers, taxpayerPan) => {
  const latest = new Map();
  headers.forEach((header) => {
    if (String(header.importStatus || "COMPLETED").toUpperCase() !== "COMPLETED") return;
    if (taxpayerPan && String(header.taxpayerPan || "").trim() !== taxpayerPan) return;
    const pan = String(header.taxpayerPan || "").trim();
    const batchId = Number(header.importBatchId || 0);
    const importedAt = String(header.importedAt || "");
    const current = latest.get(pan);
    if (!current || importedAt > current.importedAt || (importedAt === current.importedAt && batchId > current.batchId)) {
      latest.set(pan, { batchId, importedAt });
    }
  });
  return new Set(Array.from(latest.values()).map((item) => item.batchId));
};

const makeEmptyRow = (tan, institutionName, statusSeed) => ({
  id: tan || "MISSING_TAN",
  tan: tan || "Missing TAN",
  institutionName: institutionName || (tan ? "Unmapped Institution" : "Missing TAN"),
  fdInterest: 0,
  fdTds: 0,
  as26Interest: 0,
  as26Tds: 0,
  totalTdsDeposited: 0,
  differenceInterest: 0,
  differenceTds: 0,
  fdCount: 0,
  as26RowCount: 0,
  latestImportBatchId: null,
  status: statusSeed || "MATCHED",
  fdDetails: [],
  as26Details: [],
});

const resolveFdTan = (fd, institutionsById) => {
  const directTan = normalizeTan(fd.bankTAN || fd.bank_tan);
  if (directTan) return directTan;
  const institution = institutionsById.get(Number(fd.institutionId || fd.institution_id));
  return normalizeTan(institution?.tanNumber || institution?.tan_number);
};

const resolveStatus = (row, hasFdTan) => {
  if (!hasFdTan && row.fdInterest > 0) return "MISSING_TAN";
  if (row.fdInterest > 0 && row.as26Interest <= 0) return "MISSING_IN_26AS";
  if (row.fdInterest <= 0 && row.as26Interest > 0) return "MISSING_IN_FD_REGISTER";
  if (row.differenceInterest === 0 && row.differenceTds === 0) return "MATCHED";
  return "DIFFERENCE";
};

const statusSortRank = {
  MISSING_IN_FD_REGISTER: 1,
  DIFFERENCE: 2,
  MISSING_IN_26AS: 3,
  MATCHED: 4,
  MISSING_TAN: 5,
};

export const build26ASReconciliation = ({
  fds = [],
  institutions = [],
  schedules = [],
  as26Headers = [],
  taxpayerPan = "",
  startIso = "",
  endIso = "",
}) => {
  const institutionsById = new Map(institutions.map((institution) => [Number(institution.id), institution]));
  const fdsById = new Map(fds.map((fd) => [Number(fd.id), fd]));
  const rowsByTan = new Map();

  schedules.forEach((schedule) => {
    if (schedule.rowKind === "OPENING") return;
    if (startIso && String(schedule.calculationDate) < startIso) return;
    if (endIso && String(schedule.calculationDate) > endIso) return;
    const fd = fdsById.get(Number(schedule.fdId));
    if (!fd) return;

    const tan = resolveFdTan(fd, institutionsById);
    const rowKey = tan || "";
    const row = rowsByTan.get(rowKey) || makeEmptyRow(tan, fd.bankName, tan ? "MISSING_IN_26AS" : "MISSING_TAN");
    row.institutionName = tan ? row.institutionName || fd.bankName : "Missing TAN";
    const paidInterest = Number(schedule.interestPaid || 0);
    row.fdInterest = round2(row.fdInterest + paidInterest);
    row.fdTds = round2(row.fdTds + Number(schedule.tdsAmount || 0));
    row.fdDetails.push({
      fdId: fd.id,
      fdNumber: fd.fdNumber || "Pending FD Number",
      bankName: fd.bankName,
      calculationDate: schedule.calculationDate,
      interest: paidInterest,
      tds: Number(schedule.tdsAmount || 0),
    });
    row.fdCount = new Set(row.fdDetails.map((detail) => detail.fdId)).size;
    rowsByTan.set(rowKey, row);
  });

  const latestBatchIds = latestCompletedBatchIds(as26Headers, taxpayerPan);
  as26Headers.forEach((header) => {
    if (String(header.importStatus || "COMPLETED").toUpperCase() !== "COMPLETED") return;
    if (latestBatchIds.size > 0 && !latestBatchIds.has(Number(header.importBatchId || 0))) return;
    if (taxpayerPan && String(header.taxpayerPan || "").trim() !== taxpayerPan) return;
    const tan = normalizeTan(header.deductorTan || header.deductor_tan);
    if (!tan) return;
    const row = rowsByTan.get(tan) || makeEmptyRow(tan, header.deductorName || header.deductor_name, "MISSING_IN_FD_REGISTER");
    row.institutionName = row.institutionName === "Unmapped Institution" ? (header.deductorName || header.deductor_name) : row.institutionName;
    row.as26Interest = round2(row.as26Interest + Number(header.totalAmountPaidCredited || header.total_amount_paid_credited || 0));
    row.as26Tds = round2(row.as26Tds + Number(header.totalTaxDeducted || header.total_tax_deducted || 0));
    row.totalTdsDeposited = round2(row.totalTdsDeposited + Number(header.totalTdsDeposited || header.total_tds_deposited || 0));
    row.latestImportBatchId = Math.max(Number(row.latestImportBatchId || 0), Number(header.importBatchId || 0)) || null;
    row.as26Details.push({
      id: header.id,
      srNo: header.srNo || header.sr_no,
      deductorName: header.deductorName || header.deductor_name,
      deductorTan: tan,
      interest: Number(header.totalAmountPaidCredited || header.total_amount_paid_credited || 0),
      tds: Number(header.totalTaxDeducted || header.total_tax_deducted || 0),
      tdsDeposited: Number(header.totalTdsDeposited || header.total_tds_deposited || 0),
    });
    row.as26RowCount = row.as26Details.length;
    rowsByTan.set(tan, row);
  });

  const rows = Array.from(rowsByTan.values()).map((row) => {
    const differenceInterest = round2(row.fdInterest - row.as26Interest);
    const differenceTds = round2(row.fdTds - row.as26Tds);
    return {
      ...row,
      differenceInterest,
      differenceTds,
      status: resolveStatus({ ...row, differenceInterest, differenceTds }, row.tan !== "Missing TAN"),
    };
  }).sort((a, b) => {
    const rankDiff = (statusSortRank[a.status] || 99) - (statusSortRank[b.status] || 99);
    if (rankDiff !== 0) return rankDiff;
    return String(a.tan).localeCompare(String(b.tan));
  });

  const totals = rows.reduce(
    (acc, row) => ({
      fdInterest: round2(acc.fdInterest + row.fdInterest),
      fdTds: round2(acc.fdTds + row.fdTds),
      as26Interest: round2(acc.as26Interest + row.as26Interest),
      as26Tds: round2(acc.as26Tds + row.as26Tds),
      differenceInterest: round2(acc.differenceInterest + row.differenceInterest),
      differenceTds: round2(acc.differenceTds + row.differenceTds),
      totalTdsDeposited: round2(acc.totalTdsDeposited + row.totalTdsDeposited),
    }),
    { fdInterest: 0, fdTds: 0, as26Interest: 0, as26Tds: 0, differenceInterest: 0, differenceTds: 0, totalTdsDeposited: 0 },
  );

  return { rows, totals };
};

export const normalizeReconciliationStatus = (status) => String(status || "").trim().toUpperCase();
