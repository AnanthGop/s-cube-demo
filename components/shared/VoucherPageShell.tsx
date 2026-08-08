import React from "react";

interface VoucherPageShellProps {
  themeColor?: string;
  title: string;
  description?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export const VoucherPageShell: React.FC<VoucherPageShellProps> = ({
  themeColor = "brand-600",
  title,
  description,
  headerAction,
  children,
}) => (
  <div className="animate-in fade-in slide-in-from-left-4 duration-500">
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
      <div className={`bg-${themeColor} px-8 py-6 text-white`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight uppercase">
              {title}
            </h1>
            {description && (
              <p className="mt-1 text-xs font-medium text-white/80">
                {description}
              </p>
            )}
          </div>
          {headerAction}
        </div>
      </div>

      <div className="p-6 space-y-6">{children}</div>
    </div>
  </div>
);
