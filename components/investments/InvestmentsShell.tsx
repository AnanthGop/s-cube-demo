import React, { useState } from "react";
import { FDMasterPage } from "./FDMasterPage";
import { FDDetailsPage } from "./FDDetailsPage";
import { InterestSchedulePage } from "./InterestSchedulePage";
import { FDClosurePage } from "./FDClosurePage";
import { ApproveFDsPage, resolveInvestmentUserRole } from "./ApproveFDsPage";
import { InstitutionMasterPage } from "./InstitutionMasterPage";
import { FinancialReportsPage } from "./FinancialReportsPage";
import { Reconciliation26ASPage } from "./Reconciliation26ASPage";
import { Import26ASPage } from "./Import26ASPage";
import { Landing26ASPage } from "./Landing26ASPage";
import { FDMasterLandingPage } from "./FDMasterLandingPage";
import { OpeningBalancesPage } from "./OpeningBalancesPage";
import { FDAgeingPage } from "./FDAgeingPage";
import { BankBalancesPage } from "./BankBalancesPage";
import { DashboardPage } from "./DashboardPage";
import { FinancialReportsData, FixedDeposit, Institution, InterestScheduleRow, InvestmentAccrualPayload } from "./types";

type ContextView = "master" | "details" | "schedule" | "closure";

interface InvestmentsShellProps {
  activeSubTab: string;
  fds: FixedDeposit[];
  institutions: Institution[];
  schedules: InterestScheduleRow[];
  financialReports: FinancialReportsData;
  fyList: Array<{
    id: number | string;
    name?: string;
    startDate?: string;
    endDate?: string;
    startMonth?: number;
    endMonth?: number;
    status?: string;
  }>;
  fundTypes: Array<{ id: number; name: string; code?: string }>;
  locations: Array<{ id: number; name: string }>;
  currentUser?: string;
  currentUserRole?: string;
  companyHeaders?: Record<string, string>;
  canApprove?: boolean;
  canEdit?: boolean;
  users?: Array<{ name?: string; email?: string; role?: string }>;
  onUpdateFds: (next: FixedDeposit[]) => void;
  onUpdateInstitutions: (next: Institution[]) => void;
  onUpdateSchedules: (next: InterestScheduleRow[]) => void;
  onRefreshAfterUpload?: () => Promise<void> | void;
  onSaveAccrual?: (payload: InvestmentAccrualPayload) => Promise<void> | void;
  onNavigateSubTab?: (subTab: string) => void;
  themeColor?: string;
  tdsRules?: any[];
}

export const InvestmentsShell: React.FC<InvestmentsShellProps> = ({
  activeSubTab,
  fds,
  institutions,
  schedules,
  financialReports,
  fyList,
  fundTypes,
  locations,
  currentUser = "System",
  currentUserRole: explicitCurrentUserRole,
  companyHeaders = {},
  canApprove = true,
  canEdit = true,
  users = [],
  onUpdateFds,
  onUpdateInstitutions,
  onUpdateSchedules,
  onRefreshAfterUpload,
  onSaveAccrual,
  onNavigateSubTab,
  themeColor = "brand-600",
  tdsRules = [],
}) => {
  const [contextView, setContextView] = useState<ContextView>("master");
  const [selectedFdId, setSelectedFdId] = useState<number | null>(null);

  const selectedFD = selectedFdId != null ? fds.find((f) => f.id === selectedFdId) || null : null;
  const currentUserRole = explicitCurrentUserRole || resolveInvestmentUserRole(currentUser, users);

  const openDetails = (fd: FixedDeposit) => {
    setSelectedFdId(fd.id);
    setContextView("details");
  };

  const openSchedule = (fd: FixedDeposit) => {
    setSelectedFdId(fd.id);
    setContextView("schedule");
  };

  const openClosure = (fd: FixedDeposit) => {
    setSelectedFdId(fd.id);
    setContextView("closure");
  };

  const backToMaster = () => {
    setContextView("master");
    setSelectedFdId(null);
  };

  if (activeSubTab === "Dashboard") {
    return (
      <DashboardPage
        fds={fds}
        companyHeaders={companyHeaders}
        themeColor={themeColor}
      />
    );
  }

  if (activeSubTab === "FD Master") {
    return (
      <FDMasterLandingPage
        onOpenOpeningBalances={() => onNavigateSubTab?.("Opening Balances")}
        onOpenNewInvestment={() => onNavigateSubTab?.("Add New Investment")}
        onOpenApprovals={() => onNavigateSubTab?.("Approve FDs")}
        canApprove={canApprove}
        canEdit={canEdit}
      />
    );
  }

  if (activeSubTab === "Add New Investment" || activeSubTab === "FD Ageing") {
    if (contextView === "details" && selectedFD) {
      return (
        <FDDetailsPage
          fd={selectedFD}
          schedules={schedules.filter((s) => s.fdId === selectedFD.id)}
          onBack={backToMaster}
          themeColor={themeColor}
        />
      );
    }
    if (contextView === "schedule" && selectedFD) {
      return (
        <InterestSchedulePage
          fd={selectedFD}
          schedules={schedules.filter((s) => s.fdId === selectedFD.id)}
          onUpdateSchedules={(next) => {
            const others = schedules.filter((s) => s.fdId !== selectedFD.id);
            onUpdateSchedules([...others, ...next]);
          }}
          onOpenClosure={() => openClosure(selectedFD)}
          onBack={backToMaster}
          themeColor={themeColor}
          tdsRules={tdsRules}
          fyList={fyList}
        />
      );
    }
    if (contextView === "closure" && selectedFD) {
      return (
        <FDClosurePage
          fd={selectedFD}
          schedules={schedules.filter((s) => s.fdId === selectedFD.id)}
          onBack={() => setContextView("schedule")}
          onClose={(closure) => {
            onUpdateFds(
              fds.map((f) =>
                f.id === selectedFD.id
                  ? {
                      ...f,
                      status: "CLOSED",
                      closureMode: closure.mode,
                      closureDate: closure.closureDate,
                      closureAmountReceived: closure.amountReceived,
                      closureInterestComponent: closure.interestComponent,
                      closureTdsDeducted: closure.tdsDeducted,
                      closurePenaltyAmount: closure.penaltyAmount,
                      closureNotes: closure.notes,
                      updatedAt: new Date().toISOString(),
                    }
                  : f
              )
            );
            backToMaster();
          }}
          themeColor={themeColor}
        />
      );
    }

    if (activeSubTab === "FD Ageing") {
      return (
        <FDAgeingPage
          fds={fds}
          onViewDetails={openDetails}
          onViewSchedule={openSchedule}
          onViewClosure={openClosure}
          themeColor={themeColor}
        />
      );
    }

    return (
      <FDMasterPage
        data={fds}
        institutions={institutions}
        fundTypes={fundTypes}
        onUpdate={onUpdateFds}
        onRefreshAfterUpload={onRefreshAfterUpload}
        onViewDetails={openDetails}
        onViewSchedule={openSchedule}
        onViewClosure={openClosure}
        fyList={fyList}
        currentUser={currentUser}
        companyHeaders={companyHeaders}
        themeColor={themeColor}
        canEdit={canEdit}
        startInCreateMode={false}
        onBackToFDMaster={() => onNavigateSubTab?.("FD Master")}
      />
    );
  }

  if (activeSubTab === "Approve FDs") {
    if (!canApprove) {
      return (
        <FDMasterLandingPage
          onOpenOpeningBalances={() => onNavigateSubTab?.("Opening Balances")}
          onOpenNewInvestment={() => onNavigateSubTab?.("Add New Investment")}
          onOpenApprovals={() => onNavigateSubTab?.("Approve FDs")}
          canApprove={false}
          canEdit={canEdit}
        />
      );
    }
    return (
      <ApproveFDsPage
        fds={fds}
        schedules={schedules}
        currentUser={currentUser}
        currentUserRole={currentUserRole}
        onUpdateFds={onUpdateFds}
        onUpdateSchedules={onUpdateSchedules}
        onBackToFDMaster={() => onNavigateSubTab?.("FD Master")}
        companyHeaders={companyHeaders}
        themeColor={themeColor}
      />
    );
  }

  if (activeSubTab === "Institutions") {
    return (
      <InstitutionMasterPage
        data={institutions}
        onUpdate={onUpdateInstitutions}
        themeColor={themeColor}
        canEdit={canEdit}
      />
    );
  }

  if (activeSubTab === "Opening Balances") {
    return (
      <OpeningBalancesPage
        institutions={institutions}
        fundTypes={fundTypes}
        fyList={fyList}
        onRefreshAfterUpload={onRefreshAfterUpload}
        companyHeaders={companyHeaders}
        canEdit={canEdit}
        onBackToFDMaster={() => onNavigateSubTab?.("FD Master")}
        themeColor={themeColor}
      />
    );
  }

  if (activeSubTab === "Financial Reports") {
    return (
        <FinancialReportsPage
          fds={fds}
          institutions={institutions}
          schedules={schedules}
          reportData={financialReports}
          fyList={fyList}
          onSaveAccrual={onSaveAccrual}
          themeColor={themeColor}
        />
    );
  }

  if (activeSubTab === "26AS") {
    return (
      <Landing26ASPage
        onOpenImport={() => onNavigateSubTab?.("26AS Import")}
        onOpenReconciliation={() => onNavigateSubTab?.("26AS Reconciliation")}
        themeColor={themeColor}
      />
    );
  }

  if (activeSubTab === "26AS Reconciliation") {
    return (
      <Reconciliation26ASPage
        fyList={fyList}
        companyHeaders={companyHeaders}
        onBackTo26ASLanding={() => onNavigateSubTab?.("26AS")}
        themeColor={themeColor}
      />
    );
  }

  if (activeSubTab === "26AS Import") {
    return (
      <Import26ASPage
        fyList={fyList}
        companyHeaders={companyHeaders}
        onBackTo26ASLanding={() => onNavigateSubTab?.("26AS")}
        themeColor={themeColor}
      />
    );
  }

  if (activeSubTab === "Bank Balances") {
    return <BankBalancesPage themeColor={themeColor} companyHeaders={companyHeaders} />;
  }

  return (
    <div className="p-20 text-center text-slate-400 font-bold uppercase tracking-widest">
      Select an item from the menu
    </div>
  );
};
