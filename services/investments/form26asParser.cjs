const PAN_REGEX = /\b([A-Z]{5}[0-9]{4}[A-Z])\b/;
const FY_REGEX = /Financial\s*Year\s*([0-9]{4}\s*-\s*[0-9]{2})/i;
const HEADER_ROW_REGEX =
  /(?:^|\n)\s*(\d{1,3})\s*([A-Z0-9&.,'()\/\- ]+?)\s*([A-Z]{4}[A-Z0-9]{5}[A-Z])\s*([0-9,]+\.[0-9]{2})\s*([0-9,]+\.[0-9]{2})\s*([0-9,]+\.[0-9]{2})(?=\s|$)/g;

const toAmount = (value) => {
  const normalized = String(value || "").replace(/,/g, "").trim();
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeFyLabel = (value) => String(value || "").replace(/\s+/g, "");

const parseForm26ASText = (text) => {
  const source = String(text || "");
  const panAnchor = source.match(/Permanent\s*Account\s*Number\s*\(PAN\)([\s\S]{0,80})/i);
  const panMatch = (panAnchor?.[1] || source).match(PAN_REGEX);
  const fyMatch = source.match(FY_REGEX);

  const headers = [];
  const seenRows = new Set();
  let rowMatch = HEADER_ROW_REGEX.exec(source);
  while (rowMatch) {
    const srNo = Number(rowMatch[1]);
    const deductorName = String(rowMatch[2] || "").replace(/\s+/g, " ").trim();
    const deductorTan = String(rowMatch[3] || "").trim();
    const rowKey = `${srNo}`;
    if (
      Number.isFinite(srNo) &&
      srNo > 0 &&
      deductorName &&
      deductorTan &&
      !seenRows.has(rowKey)
    ) {
      seenRows.add(rowKey);
      headers.push({
        srNo,
        deductorName,
        deductorTan,
        totalAmountPaidCredited: toAmount(rowMatch[4]),
        totalTaxDeducted: toAmount(rowMatch[5]),
        totalTdsDeposited: toAmount(rowMatch[6]),
      });
    }
    rowMatch = HEADER_ROW_REGEX.exec(source);
  }

  return {
    taxpayerPan: panMatch ? panMatch[1].toUpperCase() : "",
    financialYearLabel: fyMatch ? normalizeFyLabel(fyMatch[1]).replace(/^(\d{4})-(\d{2})$/, "$1-$2") : "",
    headers,
  };
};

module.exports = {
  parseForm26ASText,
};
