import React, { useRef, useState } from "react";
import { Download, Paperclip, Trash2, Upload } from "lucide-react";
import { API_BASE_URL, absoluteApiUrl } from "../../shared/apiBase";

export interface FDAttachmentRecord {
  id: number;
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  downloadUrl: string;
}

interface FDAttachmentsPanelProps {
  attachments: FDAttachmentRecord[];
  context: "FD_MASTER" | "OPENING_BALANCE";
  title: string;
  uploadLabel: string;
  companyHeaders?: Record<string, string>;
  canEdit?: boolean;
  onChange: (attachments: FDAttachmentRecord[]) => void;
}

const toAbsoluteAttachmentUrl = (url: string) => absoluteApiUrl(url);

const formatFileSize = (value?: number) => {
  const size = Number(value || 0);
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
};

export const FDAttachmentsPanel: React.FC<FDAttachmentsPanelProps> = ({
  attachments,
  context,
  title,
  uploadLabel,
  companyHeaders = {},
  canEdit = true,
  onChange,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState("");

  const uploadFiles = async (files: FileList | null) => {
    const selectedFiles = Array.from(files || []);
    if (selectedFiles.length === 0) return;
    setIsUploading(true);
    setMessage("");
    try {
      await new Promise(resolve => setTimeout(resolve, 800)); // Simulate delay
      const uploaded = selectedFiles.map((file, idx) => ({
        id: Date.now() + idx,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        downloadUrl: "#"
      }));
      onChange([...attachments, ...uploaded]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Attachment upload failed.");
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const deleteAttachment = async (attachment: FDAttachmentRecord) => {
    setMessage("");
    try {
      await new Promise(resolve => setTimeout(resolve, 400)); // Simulate delay
      onChange(attachments.filter((item) => item.id !== attachment.id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Attachment delete failed.");
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-900/40">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-500">
            <Paperclip className="h-4 w-4" />
            {title}
          </div>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Files are stored in the FD attachments folder; only references are saved in the database.
          </p>
        </div>
        {canEdit && (
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white shadow-sm transition hover:bg-slate-700 dark:bg-white dark:text-slate-900">
            <Upload className="h-4 w-4" />
            {isUploading ? "Uploading" : "Upload Files"}
            <input
              ref={inputRef}
              aria-label={uploadLabel}
              type="file"
              accept="*/*"
              multiple
              className="sr-only"
              onChange={(event) => uploadFiles(event.target.files)}
              disabled={isUploading}
            />
          </label>
        )}
      </div>

      {attachments.length > 0 ? (
        <div className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
          {attachments.map((attachment) => (
            <div key={attachment.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{attachment.fileName}</div>
                <div className="mt-0.5 text-xs font-semibold text-slate-500">{formatFileSize(attachment.fileSize)}</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  aria-label={`Download ${attachment.fileName}`}
                  href={toAbsoluteAttachmentUrl(attachment.downloadUrl)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Delete ${attachment.fileName}`}
                    onClick={() => deleteAttachment(attachment)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-xs font-bold uppercase tracking-widest text-slate-400 dark:border-slate-700">
          No attachments uploaded
        </div>
      )}

      {message && <div className="mt-3 text-xs font-bold text-rose-600">{message}</div>}
    </section>
  );
};
