import React from "react";
import { Download, Search } from "lucide-react";

interface TableSearchExportBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  onExport: () => void;
  searchPlaceholder?: string;
  exportLabel?: string;
  children?: React.ReactNode;
}

export const TableSearchExportBar: React.FC<TableSearchExportBarProps> = ({
  searchValue,
  onSearchChange,
  onExport,
  searchPlaceholder = "Search...",
  exportLabel = "Export to Excel",
  children,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative min-w-[260px] flex-1">
        <Search className="absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium text-slate-700 outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-500/10"
        />
      </div>
      {children}
      <button
        type="button"
        onClick={onExport}
        className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white shadow-md transition hover:bg-emerald-600">
        <Download className="h-4 w-4" />
        {exportLabel}
      </button>
    </div>
  );
};
