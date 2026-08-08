import assert from "node:assert/strict";

import {
  buildWorksheetRows,
  filterRowsByQuery,
  sanitizeExcelFileName,
} from "./tableTools.js";

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase("filterRowsByQuery matches across mixed scalar and array values", () => {
  const rows = [
    {
      landlordName: "Landlord 1",
      location: "Bangalore Office",
      fundType: "LC",
      tags: ["April", "Pending"],
    },
    {
      landlordName: "Landlord 2",
      location: "Mumbai Office",
      fundType: "FCRA",
      tags: ["Approved"],
    },
  ];

  const filtered = filterRowsByQuery(rows, "bangalore pending", (row) => [
    row.landlordName,
    row.location,
    row.fundType,
    row.tags,
  ]);

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].landlordName, "Landlord 1");
});

runCase("filterRowsByQuery returns all rows for blank query", () => {
  const rows = [{ name: "A" }, { name: "B" }];
  assert.equal(filterRowsByQuery(rows, "   ").length, 2);
});

runCase("buildWorksheetRows maps function and key-based columns", () => {
  const result = buildWorksheetRows(
    [
      { name: "Landlord 1", amount: 25000, tags: ["Apr-2026", "Pending"] },
    ],
    [
      { header: "Name", value: "name" },
      { header: "Amount", value: (row) => `INR ${row.amount}` },
      { header: "Tags", value: (row) => row.tags },
    ],
  );

  assert.deepEqual(result, [
    {
      Name: "Landlord 1",
      Amount: "INR 25000",
      Tags: "Apr-2026, Pending",
    },
  ]);
});

runCase("sanitizeExcelFileName strips unsafe characters and adds extension", () => {
  assert.equal(
    sanitizeExcelFileName("Rent Review Queue: Apr/2026"),
    "Rent Review Queue Apr2026.xlsx",
  );
});
