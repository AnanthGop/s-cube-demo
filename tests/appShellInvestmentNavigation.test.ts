import assert from "node:assert/strict";
import {
  getInvestmentSidebarActiveItem,
  INVESTMENT_ALLOWED_SUBTABS,
  INVESTMENT_VISIBLE_MENU_ITEMS,
} from "../components/appShellInvestmentNavigation.ts";

assert.ok(
  INVESTMENT_ALLOWED_SUBTABS.includes("Add New Investment"),
  "new investment workflow should be a valid Investments subtab",
);
assert.ok(
  INVESTMENT_ALLOWED_SUBTABS.includes("26AS Import"),
  "26AS import workflow should be a valid Investments subtab",
);
assert.ok(
  !INVESTMENT_VISIBLE_MENU_ITEMS.includes("Add New Investment"),
  "new investment workflow should stay off the sidebar menu",
);
assert.equal(
  getInvestmentSidebarActiveItem("Add New Investment"),
  "FD Master",
  "new investment workflow should keep FD Master highlighted",
);
assert.equal(
  getInvestmentSidebarActiveItem("26AS Reconciliation"),
  "26AS",
  "26AS child workflow should keep 26AS highlighted",
);

console.log("PASS investment navigation keeps hidden workflows valid");
