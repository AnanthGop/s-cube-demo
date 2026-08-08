import React, { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, AlertTriangle } from "lucide-react";
import { FixedDeposit, InterestScheduleRow } from "./types";
import { calculateFDMetrics, formatCurrency, formatDateDDMMYYYY, toIsoDate, parseIndianAmount } from "./utils/fdCalculations";

export type ClosureMode = "MATURITY" | "PREMATURE";

export interface ClosurePayload {
  mode: ClosureMode;
  closureDate: string;
  amountReceived: number;
  interestComponent: number;
  tdsDeducted: number;
  penaltyAmount: number;
  notes?: string;
}

interface Props {
  fd: FixedDeposit;
  schedules?: InterestScheduleRow[];
  onBack: () => void;
  onClose: (payload: ClosurePayload) => void;
  themeColor?: string;
}

export const FDClosurePage: React.FC<Props> = ({ fd, schedules = [], onBack, onClose, themeColor = "brand-600" }) => {
  const fdLabel = String(fd.fdNumber || "").trim() || "Pending FD Number";
  const today = new Date().toISOString().split("T")[0];
  const isPastMaturity = new Date().getTime() >= new Date(fd.endDate).getTime();

  const [mode, setMode] = useState<ClosureMode>(isPastMaturity ? "MATURITY" : "PREMATURE");
  const [closureDate, setClosureDate] = useState<string>(today);

  const m = useMemo(() => calculateFDMetrics(fd, closureDate), [fd, closureDate]);

  const formatInputNumber = (val: string) => {
    let clean = val.replace(/[^0-9.]/g, "");
    const parts = clean.split(".");
    if (parts.length > 2) clean = parts[0] + "." + parts.slice(1).join("");
    
    let [intPart, decPart] = clean.split(".");
    if (intPart) {
      intPart = intPart.replace(/^0+/, "") || (clean.startsWith("0") ? "0" : "");
      if (intPart) {
        intPart = new Intl.NumberFormat("en-IN").format(BigInt(intPart));
      }
    }
    return decPart !== undefined ? `${intPart}.${decPart}` : intPart;
  };

  const [amountReceived, setAmountReceived] = useState<string>(() => {
    const initialM = calculateFDMetrics(fd, today);
    const initialVal = String(isPastMaturity ? initialM.maturityAmount.toFixed(2) : fd.principalAmount.toFixed(2));
    return formatInputNumber(initialVal);
  });
  const [tdsDeducted, setTdsDeducted] = useState<string>("");
  const [penaltyAmount, setPenaltyAmount] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const amount = parseIndianAmount(amountReceived);
  const tds = parseIndianAmount(tdsDeducted);
  const penalty = mode === "MATURITY" ? 0 : parseIndianAmount(penaltyAmount);
  const interestComponent = amount + tds + penalty - fd.principalAmount;

  const totalInterestPaidTillDate = useMemo(() => {
    return schedules
      .filter((s) => s.paymentReceived)
      .reduce((sum, s) => sum + (s.interestPaid || 0), 0);
  }, [schedules]);

  const totalInterest = totalInterestPaidTillDate + interestComponent;
  const netAmount = amount;

  const warnings = useMemo(() => {
    const w: string[] = [];
    if (!closureDate) w.push("Closure date is required");
    if (amount <= 0) w.push("Maturity proceeds must be greater than zero");
    if (mode === "MATURITY" && !isPastMaturity) w.push("FD has not yet reached maturity — consider PREMATURE closure");
    if (mode === "PREMATURE" && isPastMaturity) w.push("FD is already past maturity — MATURITY closure is more appropriate");
    return w;
  }, [closureDate, amount, mode, isPastMaturity]);

  const canSubmit = warnings.filter((w) => !w.startsWith("FD has")).length === 0 && amount > 0 && !!closureDate;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onClose({
      mode,
      closureDate,
      amountReceived: amount,
      interestComponent,
      tdsDeducted: tds,
      penaltyAmount: penalty,
      notes: notes || undefined,
    });
  };

  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-500 w-full">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white flex items-center justify-between`}>
          <div>
            <div className="flex items-center gap-3">
              <button onClick={onBack} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition">
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h1 className="text-2xl font-black tracking-tight uppercase">Close FD — {fdLabel}</h1>
            </div>
            <p className="text-white/80 text-xs font-medium mt-2">
              {fd.bankName} · Principal {formatCurrency(fd.principalAmount)} · Matures {formatDateDDMMYYYY(fd.endDate)}
            </p>
          </div>
        </div>

        <div className="p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="rounded-2xl px-5 py-4 bg-sky-50 dark:bg-sky-900/20 border border-sky-200 dark:border-sky-800">
              <div className="text-[10px] font-black uppercase tracking-widest text-sky-700 dark:text-sky-300">Principal</div>
              <div className="text-lg font-black text-sky-900 dark:text-sky-100 mt-1">{formatCurrency(fd.principalAmount)}</div>
            </div>
            <div className="rounded-2xl px-5 py-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
              <div className="text-[10px] font-black uppercase tracking-widest text-emerald-700 dark:text-emerald-300">Expected Maturity</div>
              <div className="text-lg font-black text-emerald-900 dark:text-emerald-100 mt-1">{formatCurrency(m.maturityAmount)}</div>
            </div>
            <div className="rounded-2xl px-5 py-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
              <div className="text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-300">Days Completed</div>
              <div className="text-lg font-black text-amber-900 dark:text-amber-100 mt-1">{m.daysCompleted}</div>
            </div>
            <div className="rounded-2xl px-5 py-4 bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-200 dark:border-cyan-800">
              <div className="text-[10px] font-black uppercase tracking-widest text-cyan-700 dark:text-cyan-300">Days Remaining</div>
              <div className="text-lg font-black text-cyan-900 dark:text-cyan-100 mt-1">{m.daysRemaining}</div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setMode("MATURITY")}
              className={`flex-1 px-6 py-4 rounded-2xl border-2 transition text-left ${
                mode === "MATURITY"
                  ? "bg-emerald-50 border-emerald-500 dark:bg-emerald-900/30"
                  : "bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-700 hover:border-emerald-300"
              }`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className={`w-4 h-4 ${mode === "MATURITY" ? "text-emerald-600" : "text-slate-400"}`} />
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-300">Maturity Closure</div>
              </div>
              <div className="text-xs text-slate-500 mt-2">Close FD on or after its scheduled maturity date at the expected maturity value.</div>
            </button>
            <button
              onClick={() => setMode("PREMATURE")}
              className={`flex-1 px-6 py-4 rounded-2xl border-2 transition text-left ${
                mode === "PREMATURE"
                  ? "bg-amber-50 border-amber-500 dark:bg-amber-900/30"
                  : "bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-700 hover:border-amber-300"
              }`}>
              <div className="flex items-center gap-2">
                <AlertTriangle className={`w-4 h-4 ${mode === "PREMATURE" ? "text-amber-600" : "text-slate-400"}`} />
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-300">Premature Closure</div>
              </div>
              <div className="text-xs text-slate-500 mt-2">Close before maturity. Banks typically apply a penalty and a reduced effective rate.</div>
            </button>
          </div>

          <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 p-6 space-y-4">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Closure Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Closure Date</label>
                <input
                  type="date"
                  value={closureDate}
                  onChange={(e) => setClosureDate(toIsoDate(e.target.value) || e.target.value)}
                  className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Maturity Proceeds</label>
                <input
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(formatInputNumber(e.target.value))}
                  className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-right tabular-nums focus:outline-none focus:border-brand-500"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Principal Proceeds (Auto)</label>
                <div className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-right tabular-nums text-slate-500">
                  {formatCurrency(fd.principalAmount)}
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Gross Interest (Auto)</label>
                <div className="mt-1 w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-right tabular-nums text-slate-500">
                  {formatCurrency(interestComponent)}
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">TDS Deducted</label>
                <input
                  value={tdsDeducted}
                  onChange={(e) => setTdsDeducted(formatInputNumber(e.target.value))}
                  className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-right tabular-nums focus:outline-none focus:border-brand-500"
                  placeholder="0.00"
                />
              </div>
              {mode === "PREMATURE" && (
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Penalty</label>
                  <input
                    value={penaltyAmount}
                    onChange={(e) => setPenaltyAmount(formatInputNumber(e.target.value))}
                    className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-right tabular-nums focus:outline-none focus:border-brand-500"
                    placeholder="0.00"
                  />
                </div>
              )}
              <div className="md:col-span-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:border-brand-500"
                  placeholder="Reason / reference / remarks"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-700">
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Total Interest</div>
                <div className="text-base font-black text-slate-800 dark:text-slate-100 mt-1 tabular-nums">{formatCurrency(totalInterest)}</div>
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Net</div>
                <div className="text-base font-black text-slate-800 dark:text-slate-100 mt-1 tabular-nums">{formatCurrency(netAmount)}</div>
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Variance vs. Maturity</div>
                <div className={`text-base font-black mt-1 tabular-nums ${amount - m.maturityAmount < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                  {formatCurrency(amount - m.maturityAmount)}
                </div>
              </div>
            </div>
          </div>

          {warnings.length > 0 && (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h4 className="text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-300">Review Before Closing</h4>
              </div>
              <ul className="text-xs text-amber-800 dark:text-amber-200 list-disc ml-5 space-y-1">
                {warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-3">
            <button
              onClick={onBack}
              className="px-6 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-black uppercase tracking-widest">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${
                canSubmit ? "bg-rose-600 hover:bg-rose-700 text-white" : "bg-slate-200 text-slate-400 cursor-not-allowed"
              }`}>
              <CheckCircle2 className="w-4 h-4" />
              Confirm Closure
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
