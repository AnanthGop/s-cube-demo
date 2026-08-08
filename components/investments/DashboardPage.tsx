import React, { useEffect, useState } from "react";
import { FixedDeposit } from "./types";
import { AlertTriangle, Clock, Landmark, TrendingDown } from "lucide-react";
import { API_BASE_URL } from "../../shared/apiBase";

interface DashboardPageProps {
  fds: FixedDeposit[];
  companyHeaders?: Record<string, string>;
  themeColor?: string;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

const parseDateString = (dateStr: string): Date | null => {
  if (!dateStr) return null;
  const parts = dateStr.split(/[-/]/);
  if (parts.length !== 3) return null;
  if (parts[0].length === 4) {
    return new Date(`${parts[0]}-${parts[1]}-${parts[2]}`);
  }
  return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  fds,
  companyHeaders = {},
  themeColor = "brand-600",
}) => {
  const [totalCorpus, setTotalCorpus] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCorpus = async () => {
      try {
        await new Promise(resolve => setTimeout(resolve, 500)); // Simulate delay
        setTotalCorpus(1500000); // Dummy corpus
      } catch (err) {
        setTotalCorpus(0);
      } finally {
        setIsLoading(false);
      }
    };
    fetchCorpus();
  }, [companyHeaders]);

  const today = new Date();
  const twoMonthsFromNow = new Date();
  twoMonthsFromNow.setMonth(today.getMonth() + 2);
  twoMonthsFromNow.setHours(23, 59, 59, 999);
  
  today.setHours(0, 0, 0, 0);

  const dueForRenewalFds = fds.filter((fd) => {
    if (fd.status === "CLOSED") return false;
    const maturityDate = parseDateString(fd.endDate);
    if (!maturityDate) return false;
    return maturityDate >= today && maturityDate <= twoMonthsFromNow;
  });

  const totalFdBalance = fds
    .filter((fd) => fd.status === "ACTIVE" || fd.status === "IN_PROGRESS" || fd.status === "MATURED")
    .reduce((acc, fd) => acc + (Number(fd.principalAmount) || 0), 0);

  const showWarning = totalCorpus !== null && totalCorpus > 0 && totalFdBalance < totalCorpus;

  const fdBalancesByInstitution = fds
    .filter((fd) => fd.status === "ACTIVE" || fd.status === "IN_PROGRESS" || fd.status === "MATURED")
    .reduce((acc, fd) => {
      const name = fd.bankName || "Unknown";
      acc[name] = (acc[name] || 0) + (Number(fd.principalAmount) || 0);
      return acc;
    }, {} as Record<string, number>);

  const chartData = Object.entries(fdBalancesByInstitution)
    .map(([name, value]) => ({
      name,
      value,
      percentage: totalFdBalance > 0 ? (value / totalFdBalance) * 100 : 0
    }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="animate-in fade-in slide-in-from-left-4 duration-500 w-full">
      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        <div className={`bg-${themeColor} px-8 py-6 text-white`}>
          <h1 className="text-2xl font-black tracking-tight uppercase">Dashboard</h1>
          <p className="text-white/80 text-xs font-medium mt-1">
            Overview of Fixed Deposits and balances.
          </p>
        </div>

        <div className="p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Card 1: FDs Due for Renewal */}
            <div className="bg-white p-6 rounded-2xl border-2 border-slate-100 shadow-sm flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest">
                    Renewals Due (Next 2 Months)
                  </h3>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className={`text-4xl font-black text-${themeColor}`}>
                      {dueForRenewalFds.length}
                    </span>
                    <span className="text-sm font-bold text-slate-400">FD(s)</span>
                  </div>
                </div>
                <div className={`p-3 rounded-xl bg-${themeColor}/10 text-${themeColor}`}>
                  <Clock size={24} />
                </div>
              </div>
              <div className="mt-4 text-xs font-bold text-slate-400 uppercase tracking-wider">
                {dueForRenewalFds.length > 0 
                  ? "Action required soon" 
                  : "No upcoming renewals"}
              </div>
            </div>

            {/* Card 2: Corpus vs FD Warning */}
            <div className="bg-white p-6 rounded-2xl border-2 border-slate-100 shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-start justify-between z-10 relative">
                <div>
                  <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest">
                    Corpus vs FD Balance
                  </h3>
                  <div className="mt-4 flex flex-col gap-1">
                    <div className="flex justify-between items-center text-sm">
                      <span className="font-semibold text-slate-600">Total FD Balance:</span>
                      <span className="font-bold text-slate-800 tabular-nums">
                        {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(totalFdBalance)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="font-semibold text-slate-600">Total Corpus:</span>
                      <span className="font-bold text-slate-800 tabular-nums">
                        {isLoading 
                          ? "Loading..." 
                          : totalCorpus !== null 
                            ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(totalCorpus)
                            : "N/A"
                        }
                      </span>
                    </div>
                  </div>
                </div>
                <div className={`p-3 rounded-xl ${showWarning ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'} z-10`}>
                  {showWarning ? <AlertTriangle size={24} /> : <Landmark size={24} />}
                </div>
              </div>

              {showWarning && (
                <div className="mt-6 flex items-center gap-2 text-xs font-bold text-amber-600 uppercase tracking-wider bg-amber-50 p-3 rounded-xl border border-amber-200">
                  <TrendingDown size={16} />
                  Warning: FD Balance is less than Total Corpus
                </div>
              )}
              {!showWarning && !isLoading && totalCorpus !== null && (
                <div className="mt-6 text-xs font-bold text-emerald-600 uppercase tracking-wider bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                  Balance is adequate
                </div>
              )}
              
            </div>

          </div>

          <div className="bg-white p-6 rounded-2xl border-2 border-slate-100 shadow-sm mt-6">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6">
              Investment Distribution by Institution
            </h3>
            <div className="space-y-4">
              {chartData.length > 0 ? (
                chartData.map((data, idx) => (
                  <div key={idx} className="relative">
                    <div className="flex justify-between items-center text-sm mb-1">
                      <span className="font-semibold text-slate-700">{data.name}</span>
                      <div className="text-right">
                        <span className="font-bold text-slate-800 tabular-nums">
                          {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(data.value)}
                        </span>
                        <span className="text-slate-500 text-xs ml-2">({data.percentage.toFixed(1)}%)</span>
                      </div>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full bg-${themeColor} rounded-full transition-all duration-1000 ease-out`}
                        style={{ width: `${data.percentage}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-sm text-slate-500 text-center py-4">No active investments found.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
