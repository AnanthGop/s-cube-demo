import React, { useEffect, useRef, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { toggleVisibleColumn } from "../../services/table/masterTableUi.js";

interface ColumnVisibilityOption<T extends string> {
  key: T;
  label: string;
}

interface ColumnVisibilityPickerProps<T extends string> {
  columns: ColumnVisibilityOption<T>[];
  visibleKeys: Set<T>;
  lockedKeys?: Set<T>;
  buttonLabel?: string;
  panelTitle?: string;
  onChange: (next: Set<T>) => void;
}

export function ColumnVisibilityPicker<T extends string>({
  columns,
  visibleKeys,
  lockedKeys = new Set<T>(),
  buttonLabel,
  panelTitle = "Show / Hide Columns",
  onChange,
}: ColumnVisibilityPickerProps<T>) {
  const [open, setOpen] = useState(false);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const updatePanelPosition = () => {
      if (!buttonRef.current || typeof window === "undefined") return;
      const rect = buttonRef.current.getBoundingClientRect();
      const panelWidth = 256;
      const margin = 16;
      const left = Math.max(
        margin,
        Math.min(rect.right - panelWidth, window.innerWidth - panelWidth - margin),
      );
      const top = rect.bottom + 8;
      setPanelStyle({
        position: "fixed",
        top,
        left,
        zIndex: 9999,
        maxHeight: Math.max(220, window.innerHeight - top - margin),
      });
    };
    updatePanelPosition();
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        !buttonRef.current?.contains(event.target as Node) &&
        !panelRef.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("resize", updatePanelPosition);
    window.addEventListener("scroll", updatePanelPosition, true);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("resize", updatePanelPosition);
      window.removeEventListener("scroll", updatePanelPosition, true);
    };
  }, [open]);

  return (
    <div className="relative ml-auto">
      <button
        ref={buttonRef}
        onClick={() => setOpen((value) => !value)}
        className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 transition flex items-center gap-2">
        <SlidersHorizontal className="w-3.5 h-3.5" />
        {buttonLabel || `Columns (${visibleKeys.size})`}
      </button>

      {open && (
        <div
          ref={panelRef}
          style={panelStyle}
          className="w-64 overflow-y-auto rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
              {panelTitle}
            </span>
            <button
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="p-2 space-y-0.5">
            {columns.map((column) => {
              const isLocked = lockedKeys.has(column.key);
              return (
                <label
                  key={column.key}
                  className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visibleKeys.has(column.key)}
                    onChange={() =>
                      onChange(
                        toggleVisibleColumn({
                          visibleKeys,
                          key: column.key,
                          lockedKeys,
                        }) as Set<T>,
                      )
                    }
                    disabled={isLocked}
                    className="w-3.5 h-3.5 accent-brand-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    {column.label}
                    {isLocked ? " (Required)" : ""}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
