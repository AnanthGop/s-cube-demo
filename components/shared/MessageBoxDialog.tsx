import React from "react";

export type MessageBoxType = "confirm" | "success" | "error" | "info";

export interface MessageBoxDialogProps {
  open: boolean;
  type?: MessageBoxType;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onCancel?: () => void;
  onConfirm?: () => void;
}

export const MessageBoxDialog: React.FC<MessageBoxDialogProps> = ({
  open,
  type = "info",
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  const isConfirm = type === "confirm";
  const isError = type === "error";
  const isSuccess = type === "success";

  const defaultTitle = isConfirm
    ? "Confirm Action"
    : isError
    ? "Error"
    : isSuccess
    ? "Success"
    : "Information";

  const displayTitle = title || defaultTitle;

  const headerBgClass = isError
    ? "bg-rose-50/60"
    : isSuccess
    ? "bg-emerald-50/60"
    : isConfirm
    ? "bg-amber-50/60"
    : "bg-sky-50/60";

  const contentBgClass = isError
    ? "bg-rose-50 border-rose-100 text-rose-700"
    : isSuccess
    ? "bg-emerald-50 border-emerald-100 text-emerald-700"
    : isConfirm
    ? "bg-amber-50 border-amber-100 text-amber-700"
    : "bg-sky-50 border-sky-100 text-sky-700";

  const confirmBtnClass = isError
    ? "bg-rose-600 hover:bg-rose-700 text-white"
    : isSuccess
    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
    : isConfirm
    ? "bg-amber-600 hover:bg-amber-700 text-white"
    : "bg-sky-600 hover:bg-sky-700 text-white";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-sm transition-all duration-300">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className={`px-6 py-5 border-b border-slate-100 ${headerBgClass}`}>
          <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">
            {displayTitle}
          </h3>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className={`rounded-2xl border px-4 py-4 text-sm leading-6 font-medium ${contentBgClass}`}>
            {message}
          </div>
        </div>
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
          {onCancel && (
            <button
              onClick={onCancel}
              className="px-5 py-2.5 border-2 border-slate-300 text-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 transition"
            >
              {cancelLabel}
            </button>
          )}
          <button
            onClick={onConfirm || onCancel}
            className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg transition ${confirmBtnClass}`}
          >
            {confirmLabel || (isConfirm ? "Confirm" : "OK")}
          </button>
        </div>
      </div>
    </div>
  );
};
