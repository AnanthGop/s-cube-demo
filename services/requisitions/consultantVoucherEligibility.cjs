const clean = (value) => String(value ?? "").trim();

const buildConsultantVoucherEligibilityFlags = (row = {}) => {
  const status = clean(row.status).toLowerCase();
  const autoPosting = clean(row.auto_posting || row.autoPosting || "Y").toUpperCase();
  const isActive = !status || status === "active";
  const isEligible = isActive && autoPosting === "Y";

  return {
    activeForJV: isEligible ? "Y" : "N",
    voucherEligible: isEligible ? "Y" : "N",
  };
};

module.exports = {
  buildConsultantVoucherEligibilityFlags,
};
