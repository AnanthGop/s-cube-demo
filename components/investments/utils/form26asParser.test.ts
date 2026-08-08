import { describe, expect, it } from "vitest";
import { parseForm26ASText } from "../../../services/investments/form26asParser.cjs";

const SAMPLE_TEXT = `
Permanent Account Number (PAN)
AADTS9185M
Financial Year
2022-23
Assessment Year
2023-24
Sr. No.Name of DeductorTAN of DeductorTotal Amount Paid/
Total Tax Deducted
1CAN FIN HOMES LIMITEDBLRC03618G599458.0059946.0059946.00
Sr. No.Name of DeductorTAN of DeductorTotal Amount Paid/
Total Tax Deducted
2INDIAN OVERSEAS BANK, REGIONAL OFFICEBLRI00093C1365212.00136521.00136521.00
`;

describe("parseForm26ASText", () => {
  it("extracts PAN, financial year, and deductor header rows", () => {
    const parsed = parseForm26ASText(SAMPLE_TEXT);
    expect(parsed.taxpayerPan).toBe("AADTS9185M");
    expect(parsed.financialYearLabel).toBe("2022-23");
    expect(parsed.headers).toHaveLength(2);
    expect(parsed.headers[0]).toMatchObject({
      srNo: 1,
      deductorName: "CAN FIN HOMES LIMITED",
      deductorTan: "BLRC03618G",
      totalAmountPaidCredited: 599458,
      totalTaxDeducted: 59946,
      totalTdsDeposited: 59946,
    });
  });

  it("keeps serial numbers unique by taking first occurrence", () => {
    const parsed = parseForm26ASText(`
      Permanent Account Number (PAN)
      AADTS9185M
      Financial Year
      2022-23
      1FIRST DEDUCTOR NAMEBLRC03618G100.0010.0010.00
      1SECOND DEDUCTOR NAMEMUMA39364D200.0020.0020.00
      2THIRD DEDUCTOR NAMEBLRI00093C300.0030.0030.00
    `);
    expect(parsed.headers).toHaveLength(2);
    expect(parsed.headers[0].deductorName).toBe("FIRST DEDUCTOR NAME");
    expect(parsed.headers[1].srNo).toBe(2);
  });
});
