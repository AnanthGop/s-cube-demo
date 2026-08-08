import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface TablePaginationFooterProps {
  totalItems: number;
  pageStartIndex: number;
  pageEndIndex: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  itemLabel?: string;
  rowsLabel?: string;
  rowsOptions?: number[];
  onPageSizeChange: (pageSize: number) => void;
  onPageChange: (page: number) => void;
  disablePagination?: boolean;
}

export const TablePaginationFooter: React.FC<TablePaginationFooterProps> = ({
  totalItems,
  pageStartIndex,
  pageEndIndex,
  currentPage,
  totalPages,
  pageSize,
  itemLabel = "entries",
  rowsLabel = "Rows",
  rowsOptions = [5, 10, 15, 25, 50, 100],
  onPageSizeChange,
  onPageChange,
  disablePagination = false,
}) => {
  return (
    <div className="mt-4 text-xs text-slate-500 font-semibold">
      {disablePagination ? (
        <>
          Showing <span className="font-black text-brand-600">{totalItems}</span>{" "}
          {itemLabel}
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            Showing{" "}
            <span className="font-black text-brand-600">
              {totalItems === 0 ? 0 : pageStartIndex + 1}
            </span>{" "}
            to <span className="font-black text-brand-600">{pageEndIndex}</span>{" "}
            of <span className="font-black">{totalItems}</span> {itemLabel}
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                {rowsLabel}
              </span>
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value) || 10)}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold">
                {rowsOptions.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-300 bg-white text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-black text-slate-600">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage >= totalPages}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-300 bg-white text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
