import React from "react";
import { ArrowRight, FileSpreadsheet, PlusCircle, ShieldCheck } from "lucide-react";

interface FDMasterLandingPageProps {
  onOpenOpeningBalances: () => void;
  onOpenNewInvestment: () => void;
  onOpenApprovals: () => void;
  canApprove?: boolean;
  canEdit?: boolean;
}

const cardClass =
  "group rounded-lg border border-slate-200 bg-white p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:hover:border-teal-400";
const iconClass =
  "flex h-11 w-11 items-center justify-center rounded-lg bg-teal-50 text-teal-700 transition-colors group-hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-200 dark:group-hover:bg-teal-500/25";

export const FDMasterLandingPage: React.FC<FDMasterLandingPageProps> = ({
  onOpenOpeningBalances,
  onOpenNewInvestment,
  onOpenApprovals,
  canApprove = true,
  canEdit = true,
}) => {
  const cards = [
    {
      title: canEdit ? "Add Opening Balances" : "View Opening Balances",
      description: canEdit
        ? "Upload or manage FY opening balances for existing fixed deposits."
        : "View opening balance details for existing fixed deposits.",
      icon: <FileSpreadsheet size={20} />,
      onClick: onOpenOpeningBalances,
      hidden: true,
    },
    {
      title: canEdit ? "Add New Investment / View Active Investments" : "View Active Investments",
      description: canEdit
        ? "Create a new fixed deposit or view and manage all active investments."
        : "View active investments for the selected company.",
      icon: <PlusCircle size={20} />,
      onClick: onOpenNewInvestment,
    },
    {
      title: "Approve Investments",
      description: "Review pending fixed deposits and approve or reject submissions.",
      icon: <ShieldCheck size={20} />,
      onClick: onOpenApprovals,
      approvalOnly: true,
    },
  ].filter((card) => !card.hidden && (!card.approvalOnly || canApprove));

  return (
    <div className="min-h-[calc(100vh-8rem)] animate-in fade-in slide-in-from-left-4 duration-500">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <p className="text-[11px] font-black uppercase tracking-[0.25em] text-teal-700 dark:text-teal-300">
          Investments
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white">
          Investment Master
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          Choose the fixed deposit workflow you want to continue.
        </p>
      </div>

      <div className="grid gap-4 pt-6 md:grid-cols-3">
        {cards.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={card.onClick}
            className={cardClass}
          >
            <div className="flex items-center justify-between gap-4">
              <div className={iconClass}>{card.icon}</div>
              <ArrowRight
                size={18}
                className="text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-teal-600"
              />
            </div>
            <h2 className="mt-5 text-lg font-black tracking-tight text-slate-950 dark:text-white">
              {card.title}
            </h2>
            <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
              {card.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};
