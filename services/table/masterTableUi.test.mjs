import assert from "node:assert/strict";
import {
  buildPaginationState,
  buildSoftDeleteConfirmationMessage,
  getVisibleColumns,
  toggleVisibleColumn,
} from "./masterTableUi.js";

{
  const rows = Array.from({ length: 23 }, (_, index) => ({ id: index + 1 }));
  const pagination = buildPaginationState({
    rows,
    currentPage: 2,
    pageSize: 10,
  });

  assert.equal(pagination.totalPages, 3);
  assert.equal(pagination.currentPage, 2);
  assert.equal(pagination.pageStartIndex, 10);
  assert.equal(pagination.pageEndIndex, 20);
  assert.deepEqual(
    pagination.paginatedRows.map((row) => row.id),
    [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  );
  console.log("PASS builds paginated slices with start and end indexes");
}

{
  const rows = Array.from({ length: 4 }, (_, index) => ({ id: index + 1 }));
  const pagination = buildPaginationState({
    rows,
    currentPage: 9,
    pageSize: 3,
  });

  assert.equal(pagination.totalPages, 2);
  assert.equal(pagination.currentPage, 2);
  assert.equal(pagination.pageStartIndex, 3);
  assert.equal(pagination.pageEndIndex, 4);
  assert.deepEqual(
    pagination.paginatedRows.map((row) => row.id),
    [4],
  );
  console.log("PASS clamps the current page to the available page range");
}

{
  const rows = Array.from({ length: 7 }, (_, index) => ({ id: index + 1 }));
  const pagination = buildPaginationState({
    rows,
    currentPage: 3,
    pageSize: 5,
    disablePagination: true,
  });

  assert.equal(pagination.totalPages, 1);
  assert.equal(pagination.currentPage, 1);
  assert.equal(pagination.pageStartIndex, 0);
  assert.equal(pagination.pageEndIndex, 7);
  assert.deepEqual(
    pagination.paginatedRows.map((row) => row.id),
    [1, 2, 3, 4, 5, 6, 7],
  );
  console.log("PASS returns the full row set when pagination is disabled");
}

{
  const message = buildSoftDeleteConfirmationMessage({
    count: 2,
    nounSingular: "consultant record",
    nounPlural: "consultant records",
    subjectSingular: "consultant agreement",
    subjectPlural: "consultant agreements",
  });

  assert.equal(
    message,
    "Are you sure you want to delete 2 selected consultant records? This will mark the selected consultant agreements inactive and remove only unposted recurring schedule rows.",
  );
  console.log("PASS builds the shared soft-delete confirmation message");
}

{
  const next = toggleVisibleColumn({
    visibleKeys: new Set(["vendorName", "location", "status"]),
    key: "location",
    lockedKeys: new Set(["vendorName"]),
  });

  assert.deepEqual([...next].sort(), ["status", "vendorName"]);
  console.log("PASS removes an unlocked visible column");
}

{
  const next = toggleVisibleColumn({
    visibleKeys: new Set(["vendorName", "location"]),
    key: "vendorName",
    lockedKeys: new Set(["vendorName"]),
  });

  assert.deepEqual([...next].sort(), ["location", "vendorName"]);
  console.log("PASS preserves locked columns in the visibility set");
}

{
  const visibleColumns = getVisibleColumns({
    columns: [
      { key: "vendorName", label: "Vendor" },
      { key: "location", label: "Location" },
      { key: "status", label: "Status" },
    ],
    visibleKeys: new Set(["vendorName", "status"]),
  });

  assert.deepEqual(
    visibleColumns.map((column) => column.key),
    ["vendorName", "status"],
  );
  console.log("PASS returns only the selected columns in original order");
}
