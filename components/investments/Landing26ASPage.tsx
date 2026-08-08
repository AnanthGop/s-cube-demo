import React from "react";
import { ArrowRight, FileCheck2, UploadCloud } from "lucide-react";

interface Landing26ASPageProps {
  onOpenImport: () => void;
  onOpenReconciliation: () => void;
  themeColor?: string;
}

export const Landing26ASPage: React.FC<Landing26ASPageProps> = ({
  onOpenImport,
  onOpenReconciliation,
  themeColor = "brand-600",
}) => {
  const cardClass =
    "group rounded-lg border border-slate-200 bg-white p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:hover:border-teal-400";
  const iconClass =
    "flex h-11 w-11 items-center justify-center rounded-lg bg-teal-50 text-teal-700 transition-colors group-hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-200 dark:group-hover:bg-teal-500/25";

  return (
    <div className="animate-in fade-in slide-in-from-left-4 duration-500 w-full">
      <div
        data-testid="landing-26as-shell"
        className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden dark:border-slate-800 dark:bg-slate-950"
      >
        <div
          data-testid="landing-26as-header"
          className={`bg-${themeColor} px-8 py-6 text-white`}
        >
          <p className="text-[11px] font-black uppercase tracking-[0.25em] text-white/80">
            Investments
          </p>
          <h1 className="mt-3 text-2xl font-black tracking-tight uppercase">
            26AS
          </h1>
          <p className="mt-2 max-w-3xl text-xs font-medium text-white/80">
            Open the Form 26AS import workflow or reconcile imported 26AS totals against the FD register.
          </p>
        </div>

        <div className="p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <button
              type="button"
              onClick={onOpenImport}
              className={cardClass}>
              <div className="flex items-center justify-between gap-4">
                <div className={iconClass}>
                  <UploadCloud size={20} />
                </div>
                <ArrowRight
                  size={18}
                  className="text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-teal-600"
                />
              </div>
              <h2 className="mt-5 text-lg font-black tracking-tight text-slate-950 dark:text-white">
                26AS Import
              </h2>
              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Upload and review Form 26AS deductor header rows.
              </p>
            </button>

            <button
              type="button"
              onClick={onOpenReconciliation}
              className={cardClass}>
              <div className="flex items-center justify-between gap-4">
                <div className={iconClass}>
                  <FileCheck2 size={20} />
                </div>
                <ArrowRight
                  size={18}
                  className="text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-teal-600"
                />
              </div>
              <h2 className="mt-5 text-lg font-black tracking-tight text-slate-950 dark:text-white">
                26AS Reconciliation
              </h2>
              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                Compare imported Form 26AS totals with FD register interest and TDS.
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
