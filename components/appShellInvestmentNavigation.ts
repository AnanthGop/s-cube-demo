export const INVESTMENT_VISIBLE_MENU_ITEMS = [
  "Dashboard",
  "Institutions",
  "FD Master",
  "FD Ageing",
  "Financial Reports",
  "26AS",
  "Bank Balances",
];

export const INVESTMENT_WORKFLOW_SUBTABS = [
  "Add New Investment",
  "Opening Balances",
  "Approve FDs",
  "26AS Import",
  "26AS Reconciliation",
];

export const INVESTMENT_ALLOWED_SUBTABS = [
  ...INVESTMENT_VISIBLE_MENU_ITEMS,
  ...INVESTMENT_WORKFLOW_SUBTABS,
];

const FD_MASTER_WORKFLOW_SUBTABS = [
  "FD Master",
  "Add New Investment",
  "Opening Balances",
  "Approve FDs",
];

const FORM_26AS_WORKFLOW_SUBTABS = [
  "26AS",
  "26AS Import",
  "26AS Reconciliation",
];

export const getInvestmentSidebarActiveItem = (activeSubTab: string) => {
  if (FD_MASTER_WORKFLOW_SUBTABS.includes(activeSubTab)) return "FD Master";
  if (FORM_26AS_WORKFLOW_SUBTABS.includes(activeSubTab)) return "26AS";
  return activeSubTab;
};
