import React from "react";
import { ArrowLeft, Calendar, TrendingUp, Calculator } from "lucide-react";
import { FixedDeposit, InterestScheduleRow, INVESTMENT_TYPE_LABEL, INTEREST_TYPE_LABEL, FREQUENCY_LABEL, FD_STATUS_LABEL } from "./types";
import { calculateFDMetrics, formatCurrency, formatDateDDMMYYYY } from "./utils/fdCalculations";

interface Props {
  fd: FixedDeposit;
  schedules: InterestScheduleRow[];
  onBack: () => void;
  themeColor?: string;
}

const StatCard: React.FC<{ label: string; value: string; tone: string }> = ({ label, value, tone }) => (
  <div className={`rounded-2xl px-6 py-5 shadow-sm border ${tone}`}>
    <div className="text-[10px] font-black uppercase tracking-widest opacity-70">{label}</div>
    <div className="text-xl font-black mt-2">{value}</div>
  </div>
);

export const FDDetailsPage: React.FC<Props> = ({ fd, schedules, onBack, themeColor = "brand-600" }) => {
  const fdLabel = String(fd.fdNumber || "").trim() || "Pending FD Number";
  const m = calculateFDMetrics(fd);
  const baseInterestPaid = schedules.reduce((s, r) => s + (r.interestPaid || 0), 0);
  const baseTdsTotal = schedules.reduce((s, r) => s + (r.tdsAmount || 0), 0);
  
  const isClosed = fd.status === "CLOSED" || fd.status === "MATURED";
  const interestPaid = baseInterestPaid + (isClosed ? (fd.closureInterestComponent || 0) : 0);
  const tdsTotal = baseTdsTotal + (isClosed ? (fd.closureTdsDeducted || 0) : 0);

  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-500 w-full">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white flex items-center justify-between`}>
          <div>
            <div className="flex items-center gap-3">
              <button
                onClick={onBack}
                className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition">
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h1 className="text-2xl font-black tracking-tight uppercase">FD Details — {fdLabel}</h1>
            </div>
            <p className="text-white/80 text-xs font-medium mt-2">
              {INVESTMENT_TYPE_LABEL[fd.investmentType]} · {fd.bankName} · {fd.bankBranch}
            </p>
          </div>
          <span className="px-4 py-2 rounded-xl bg-white/20 text-xs font-black uppercase tracking-widest">
            {FD_STATUS_LABEL[fd.status]}
          </span>
        </div>

        <div className="p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <StatCard label="Principal" value={formatCurrency(fd.principalAmount)} tone="bg-sky-50 border-sky-200 text-sky-800" />
            <StatCard label="Maturity Value" value={formatCurrency(m.maturityAmount)} tone="bg-emerald-50 border-emerald-200 text-emerald-800" />
            <StatCard label="Total Interest" value={formatCurrency(m.totalInterest)} tone="bg-amber-50 border-amber-200 text-amber-800" />
            <StatCard label="Current Value" value={formatCurrency(m.currentValue)} tone="bg-cyan-50 border-cyan-200 text-cyan-800" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 bg-slate-50 dark:bg-slate-900/40">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-brand-600" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500">FD Terms</h3>
              </div>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <dt className="text-slate-500">Rate of Interest</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{fd.rateOfInterest.toFixed(2)} %</dd>
                <dt className="text-slate-500">Interest Type</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{INTEREST_TYPE_LABEL[fd.interestType]}</dd>
                <dt className="text-slate-500">Frequency</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{FREQUENCY_LABEL[fd.frequency]}</dd>
                <dt className="text-slate-500">Fund Type</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{fd.fundType || "—"}</dd>
                <dt className="text-slate-500">Bank TAN</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{fd.bankTAN || "—"}</dd>
              </dl>
            </div>

            <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 bg-slate-50 dark:bg-slate-900/40">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="w-4 h-4 text-brand-600" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Timeline</h3>
              </div>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <dt className="text-slate-500">Start Date</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{formatDateDDMMYYYY(fd.startDate)}</dd>
                <dt className="text-slate-500">End Date</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{formatDateDDMMYYYY(fd.endDate)}</dd>
                <dt className="text-slate-500">Days Completed</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{m.daysCompleted}</dd>
                <dt className="text-slate-500">Days Remaining</dt>
                <dd className="font-bold text-slate-800 dark:text-slate-100">{m.daysRemaining}</dd>
              </dl>
            </div>
          </div>

          <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 bg-white dark:bg-slate-800">
            <div className="flex items-center gap-2 mb-4">
              <Calculator className="w-4 h-4 text-brand-600" />
              <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Realized Interest</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Interest Paid</div>
                <div className="text-lg font-black text-slate-800 dark:text-slate-100 mt-1">{formatCurrency(interestPaid)}</div>
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">TDS Deducted</div>
                <div className="text-lg font-black text-slate-800 dark:text-slate-100 mt-1">{formatCurrency(tdsTotal)}</div>
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Net Realized</div>
                <div className="text-lg font-black text-slate-800 dark:text-slate-100 mt-1">{formatCurrency(interestPaid - tdsTotal)}</div>
              </div>
            </div>
            {schedules.length === 0 && (
              <p className="text-xs text-slate-400 mt-4">
                No schedule generated yet. Open "Interest Schedule" from the FD Master row to generate one.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
