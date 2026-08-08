import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Pencil, Trash2 } from "lucide-react";
import { Institution, INVESTMENT_TYPE_LABEL, InvestmentType } from "./types";
import { TablePaginationFooter } from "../shared/TablePaginationFooter";

interface Props {
  data: Institution[];
  onUpdate: (next: Institution[]) => void;
  themeColor?: string;
  canEdit?: boolean;
}

interface FormState {
  institutionType: InvestmentType;
  institutionName: string;
  branchName: string;
  city: string;
  tanNumber: string;
}

interface InstitutionDialogState {
  title: string;
  message: string;
}

const emptyForm: FormState = {
  institutionType: "BANKS",
  institutionName: "",
  branchName: "",
  city: "",
  tanNumber: "",
};

const INDIAN_TAN_PATTERN = /^[A-Z]{4}\d{5}[A-Z]$/;

const normalizeInstitutionName = (value: string): string =>
  value.trim().replace(/\s+/g, " ").toLowerCase();

const normalizeTanNumber = (value: string): string => value.trim().toUpperCase();

const isValidIndianTan = (value: string): boolean => INDIAN_TAN_PATTERN.test(value);

const nextTemporaryId = (rows: Institution[]): number =>
  rows.reduce((min, r) => Math.min(min, r.id || 0), 0) - 1;

export const InstitutionMasterPage: React.FC<Props> = ({ data, onUpdate, themeColor = "brand-600", canEdit = true }) => {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [dialog, setDialog] = useState<InstitutionDialogState | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter((r) =>
      [r.institutionName, r.branchName, r.city, r.tanNumber, INVESTMENT_TYPE_LABEL[r.institutionType]]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [data, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);
  const pageData = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize],
  );
  const pageStart = filtered.length === 0 ? 0 : (currentPage - 1) * pageSize;
  const pageEnd = Math.min(currentPage * pageSize, filtered.length);

  const showAlert = (title: string, message: string) => {
    setDialog({ title, message });
  };

  const closeDialog = () => setDialog(null);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setIsFormOpen(false);
  };

  const openCreate = () => {
    if (!canEdit) return;
    setEditingId(null);
    setForm(emptyForm);
    setIsFormOpen(true);
  };

  const openEdit = (row: Institution) => {
    if (!canEdit) return;
    setEditingId(row.id);
    setForm({
      institutionType: row.institutionType,
      institutionName: row.institutionName,
      branchName: row.branchName,
      city: row.city || "",
      tanNumber: row.tanNumber || "",
    });
    setIsFormOpen(true);
  };

  const save = () => {
    if (!canEdit) return;
    const institutionName = form.institutionName.trim();
    const branchName = form.branchName.trim();
    const city = form.city.trim();
    const tanNumber = normalizeTanNumber(form.tanNumber);

    if (!institutionName || !branchName) {
      showAlert("Missing Details", "Institution name and branch name are required.");
      return;
    }
    if (tanNumber && !isValidIndianTan(tanNumber)) {
      showAlert("Invalid TAN", "TAN must be a valid 10-character Indian TAN, e.g. ABCD12345E.");
      return;
    }
    const duplicateName = data.some(
      (r) =>
        r.id !== editingId &&
        r.institutionType === form.institutionType &&
        normalizeInstitutionName(r.institutionName) === normalizeInstitutionName(institutionName),
    );
    if (duplicateName) {
      showAlert("Duplicate Institution", "An institution with this name already exists in the selected category.");
      return;
    }

    const now = new Date().toISOString();
    if (editingId != null) {
      onUpdate(
        data.map((r) =>
          r.id === editingId
            ? {
                ...r,
                institutionType: form.institutionType,
                institutionName,
                branchName,
                city: city || undefined,
                tanNumber: tanNumber || undefined,
                updatedAt: now,
              }
            : r,
        ),
      );
    } else {
      const newRow: Institution = {
        id: nextTemporaryId(data),
        institutionType: form.institutionType,
        institutionName,
        branchName,
        city: city || undefined,
        tanNumber: tanNumber || undefined,
        createdAt: now,
        updatedAt: now,
      };
      onUpdate([...data, newRow]);
    }
    resetForm();
  };

  const remove = (id: number) => {
    if (!canEdit) return;
    if (!window.confirm("Delete this institution?")) return;
    onUpdate(data.filter((r) => r.id !== id));
  };

  const dialogView = dialog && (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="institution-dialog-title"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 id="institution-dialog-title" className="text-base font-black uppercase tracking-tight text-slate-900 dark:text-slate-100">
              {dialog.title}
            </h3>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {dialog.message}
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-3 bg-white px-5 py-4 dark:bg-slate-900">
          <button
            type="button"
            onClick={closeDialog}
            className="rounded-xl bg-brand-600 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white shadow-lg transition hover:bg-brand-700"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );

  if (isFormOpen) {
    return (
      <div className="animate-in fade-in slide-in-from-right-4 duration-500 w-full">
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className={`bg-${themeColor} px-6 py-4 sm:px-8 sm:py-5 text-white flex items-center justify-between`}>
            <div>
              <h1 className="text-2xl font-black tracking-tight uppercase">
                {editingId != null ? "Edit Institution" : "New Institution"}
              </h1>
              <p className="text-white/80 text-xs font-medium mt-1">Bank / NBFC / Government / Mutual Fund master</p>
            </div>
          </div>
          <div className="p-5 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Institution Type
                </label>
                <select
                  aria-label="Institution Type"
                  value={form.institutionType}
                  onChange={(e) => setForm((p) => ({ ...p, institutionType: e.target.value as InvestmentType }))}
                  className="w-full px-4 py-3 h-[48px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm">
                  {(Object.keys(INVESTMENT_TYPE_LABEL) as InvestmentType[]).map((k) => (
                    <option key={k} value={k}>{INVESTMENT_TYPE_LABEL[k]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Institution Name
                </label>
                <input
                  value={form.institutionName}
                  onChange={(e) => setForm((p) => ({ ...p, institutionName: e.target.value }))}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm"
                  placeholder="e.g. HDFC Bank"
                />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Branch Name
                </label>
                <input
                  value={form.branchName}
                  onChange={(e) => setForm((p) => ({ ...p, branchName: e.target.value }))}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm"
                  placeholder="e.g. Andheri East"
                />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                  City
                </label>
                <input
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm"
                />
              </div>
              <div>
                <label className="block mb-2 text-[10px] font-black uppercase tracking-widest text-slate-500">
                  TAN Number
                </label>
                <input
                  aria-label="TAN Number"
                  value={form.tanNumber}
                  onChange={(e) => setForm((p) => ({ ...p, tanNumber: e.target.value.toUpperCase() }))}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm"
                  placeholder="e.g. ABCD12345E"
                />
              </div>
            </div>
            <div className="pt-6 mt-8 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-4">
              <button
                onClick={resetForm}
                className="px-8 py-3 border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 dark:hover:bg-slate-700 transition">
                Cancel
              </button>
              <button
                onClick={save}
                className={`px-10 py-3 bg-${themeColor} text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg`}>
                {editingId != null ? "Save Changes" : "Create Institution"}
              </button>
            </div>
          </div>
        </div>
        {dialogView}
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-left-4 duration-500 w-full">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className={`bg-${themeColor} px-6 py-4 sm:px-8 sm:py-5 text-white`}>
          <h1 className="text-2xl font-black tracking-tight uppercase">Institutions Master</h1>
          <p className="text-white/80 text-xs font-medium mt-1">
            Banks, NBFCs, government issuers and mutual fund houses where investments are placed.
          </p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/50 px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-3">
          {canEdit && (
            <button
              onClick={openCreate}
              className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg">
              Add Institution
            </button>
          )}
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by name, branch, city…"
            className="flex-1 min-w-[240px] px-4 py-2.5 bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-brand-500 text-sm"
          />
        </div>

        <div className="p-6">
          <div className="overflow-auto rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-lg">
            <table className="w-full min-w-max text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 text-[9px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest border-b-2 border-slate-300 dark:border-slate-700">
                  <th className="px-4 py-4">Type</th>
                  <th className="px-4 py-4">Institution Name</th>
                  <th className="px-4 py-4">Branch</th>
                  <th className="px-4 py-4">City</th>
                  <th className="px-4 py-4">TAN</th>
                  <th className="px-4 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center text-xs uppercase tracking-widest text-slate-400">
                      {canEdit ? 'No institutions yet. Click "Add Institution" to create one.' : "No institutions found."}
                    </td>
                  </tr>
                ) : (
                  pageData.map((row) => (
                    <tr key={row.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                      <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {INVESTMENT_TYPE_LABEL[row.institutionType]}
                      </td>
                      <td className="px-4 py-3 text-sm font-bold text-slate-800 dark:text-slate-100">{row.institutionName}</td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">{row.branchName}</td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">{row.city || "—"}</td>
                      <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">{row.tanNumber || "—"}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          {canEdit && (
                            <>
                              <button
                                onClick={() => openEdit(row)}
                                className="p-2 rounded-lg text-brand-600 hover:bg-brand-500/10 transition"
                                title="Edit">
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => remove(row.id)}
                                className="p-2 rounded-lg text-rose-600 hover:bg-rose-500/10 transition"
                                title="Delete">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <TablePaginationFooter
            totalItems={filtered.length}
            pageStartIndex={pageStart}
            pageEndIndex={pageEnd}
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            itemLabel="institutions"
            onPageChange={setCurrentPage}
            onPageSizeChange={(s) => {
              setPageSize(s);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>
      {dialogView}
    </div>
  );
};
