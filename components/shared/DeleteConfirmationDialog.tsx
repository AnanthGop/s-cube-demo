import React from "react";

interface DeleteConfirmationDialogProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  message: string;
  footnote?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export const DeleteConfirmationDialog: React.FC<
  DeleteConfirmationDialogProps
> = ({
  open,
  title = "Confirm Deletion",
  subtitle = "Please confirm before we update the record lifecycle.",
  message,
  footnote = "Posted voucher history will be retained. Only the active agreement state and unposted schedules will be updated.",
  confirmLabel = "Confirm Delete",
  cancelLabel = "Cancel",
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 bg-rose-50/60">
          <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">
            {title}
          </h3>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-slate-700 leading-6">
            {message}
          </div>
          {footnote && <p className="text-xs text-slate-500">{footnote}</p>}
        </div>
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-5 py-2.5 border-2 border-slate-300 text-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 transition">
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className="px-5 py-2.5 bg-rose-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg hover:bg-rose-700 transition">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
