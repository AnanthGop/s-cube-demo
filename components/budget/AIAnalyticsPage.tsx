import React, { useState } from "react";
import {
  Sparkles,
  Gauge,
  AlertTriangle,
  PiggyBank,
  Activity,
  TrendingUp,
  TrendingDown,
  Lightbulb,
  ArrowRight,
  RefreshCw,
} from "lucide-react";

interface UserItem {
  id?: number | string;
  name?: string;
  status?: string;
}

interface AIAnalyticsPageProps {
  themeColor: string;
  users?: UserItem[];
}

type Tone = "brand" | "amber" | "emerald" | "rose";
type Severity = "High" | "Medium" | "Low" | "Opportunity";

interface SummaryCard {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  tone: Tone;
}

interface Insight {
  id: string;
  category: string;
  severity: Severity;
  title: string;
  detail: string;
  action: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

// Tone class maps kept as full literal strings so Tailwind's JIT picks them up.
const TONE_BG: Record<Tone, string> = {
  brand: "bg-brand-50 text-brand-600 dark:bg-brand-900/20 dark:text-brand-300",
  amber:
    "bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-300",
  emerald:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-300",
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-300",
};

const SEVERITY_BADGE: Record<Severity, string> = {
  High: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
  Medium:
    "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  Low: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
  Opportunity:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
};

const SUMMARY: SummaryCard[] = [
  {
    label: "Forecast Confidence",
    value: "87%",
    sub: "Model agreement across ledgers",
    icon: Gauge,
    tone: "brand",
  },
  {
    label: "Projected Year-End Variance",
    value: "+₹3.2L",
    sub: "Tracking over approved budget",
    icon: AlertTriangle,
    tone: "amber",
  },
  {
    label: "Savings Opportunity",
    value: "₹1.8L",
    sub: "Identified across 3 heads",
    icon: PiggyBank,
    tone: "emerald",
  },
  {
    label: "Anomalies Detected",
    value: "4",
    sub: "Unusual movements this FY",
    icon: Activity,
    tone: "rose",
  },
];

const INSIGHTS: Insight[] = [
  {
    id: "ins-1",
    category: "Overspend Risk",
    severity: "High",
    title: "IT Infrastructure is trending 22% above budget",
    detail:
      "Actual + forecast outlook is pacing over the ₹25,000 base budget, driven by higher cloud usage since Q3.",
    action:
      "Review vendor contracts and cap non-critical cloud spend before Q4.",
    icon: TrendingUp,
  },
  {
    id: "ins-2",
    category: "Anomaly",
    severity: "Medium",
    title: "Unusual income spike in December (Corporate CSR – Tata)",
    detail:
      "₹1,00,000 was recognised in Dec against ₹0 in surrounding months — worth confirming the recognition timing.",
    action: "Verify the milestone / receipt date with the donor team.",
    icon: AlertTriangle,
  },
  {
    id: "ins-3",
    category: "Savings Opportunity",
    severity: "Opportunity",
    title: "Utilities can be optimised by ~₹1.1L annually",
    detail:
      "Power and water costs peak in summer; a fixed-tariff plan would smooth and reduce overall spend.",
    action: "Request quotes for a fixed commercial tariff for the HQ.",
    icon: PiggyBank,
  },
  {
    id: "ins-4",
    category: "Trend",
    severity: "Low",
    title: "Consultant fees have stabilised after the Q2 spike",
    detail:
      "Monthly run-rate has held at ₹5,000 for four consecutive months, in line with the agreement.",
    action: "No action needed — keep monitoring against the 194J TDS threshold.",
    icon: TrendingDown,
  },
  {
    id: "ins-5",
    category: "Recommendation",
    severity: "Opportunity",
    title: "Reallocate underused travel budget to programme delivery",
    detail:
      "Travel is pacing ~18% under budget YTD while programme heads are near their limits.",
    action: "Propose a mid-year reallocation of ₹40,000 in the next review.",
    icon: Lightbulb,
  },
];

export const AIAnalyticsPage: React.FC<AIAnalyticsPageProps> = ({
  themeColor,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [runId, setRunId] = useState(0);

  const regenerate = () => {
    if (isAnalyzing) return;
    setIsAnalyzing(true);
    // Brief "analysing" state so the demo reads as a fresh AI pass.
    window.setTimeout(() => {
      setIsAnalyzing(false);
      setRunId((n) => n + 1);
    }, 900);
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 w-full">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        {/* Header */}
        <div
          className={`bg-${themeColor} px-8 py-5 flex items-center justify-between text-white`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">
                AI Budget Analytics
              </h2>
              <p className="text-white/70 text-xs font-medium mt-0.5">
                AI-generated insights across your budgets, actuals and forecasts
              </p>
            </div>
          </div>
          <button
            onClick={regenerate}
            disabled={isAnalyzing}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-md transition border bg-white/20 hover:bg-white/30 text-white border-white/30 disabled:opacity-60">
            <RefreshCw
              size={14}
              className={isAnalyzing ? "animate-spin" : ""}
            />
            {isAnalyzing ? "Analysing…" : "Regenerate Insights"}
          </button>
        </div>

        {/* Summary cards */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {SUMMARY.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${TONE_BG[card.tone]}`}>
                  <Icon size={18} />
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {card.value}
                </div>
                <div className="text-[11px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 mt-1">
                  {card.label}
                </div>
                <div className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                  {card.sub}
                </div>
              </div>
            );
          })}
        </div>

        {/* Insights */}
        <div className="px-6 pb-6">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles
              size={16}
              className={`text-${themeColor}`}
            />
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-600 dark:text-slate-300">
              Key Insights
            </h3>
          </div>

          <div
            key={runId}
            className="space-y-3 animate-in fade-in duration-500">
            {INSIGHTS.map((insight) => {
              const Icon = insight.icon;
              return (
                <div
                  key={insight.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-200">
                      <Icon size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${SEVERITY_BADGE[insight.severity]}`}>
                          {insight.severity}
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
                          {insight.category}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {insight.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {insight.detail}
                      </div>
                      <div className="flex items-center gap-1.5 mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <ArrowRight
                          size={13}
                          className={`text-${themeColor}`}
                        />
                        <span>{insight.action}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 dark:bg-slate-900/50 px-6 py-4 border-t border-slate-200 dark:border-slate-700 text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-2">
          <Sparkles size={12} />
          AI-generated insights • demo data • figures in INR
        </div>
      </div>
    </div>
  );
};
