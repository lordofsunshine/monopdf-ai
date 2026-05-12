"use client";

import { FileText } from "lucide-react";
import { DownloadButton } from "@/components/DownloadButton";

type PdfPreviewProps = {
  previewUrl?: string;
  downloadUrl?: string;
  fileName?: string;
  pages?: number;
};

export function PdfPreview({
  previewUrl,
  downloadUrl,
  fileName,
  pages,
}: PdfPreviewProps) {
  if (!previewUrl || !downloadUrl || !fileName) {
    return (
      <section className="flex min-h-[360px] items-center justify-center rounded-md border border-dashed border-neutral-300 bg-neutral-50 text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400">
        <div className="grid justify-items-center gap-3 text-center">
          <FileText className="h-8 w-8" />
          <p className="max-w-xs text-sm">
            Your PDF preview will appear here after generation.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="grid gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-neutral-950 dark:text-neutral-50">
            {fileName}
          </p>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {pages ? `${pages} ${pages === 1 ? "page" : "pages"}` : "PDF ready"}
          </p>
        </div>
        <DownloadButton url={downloadUrl} fileName={fileName} />
      </div>
      <div className="h-[620px] overflow-hidden rounded-md border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
        <iframe
          title="PDF preview"
          src={previewUrl}
          className="h-full w-full"
        />
      </div>
    </section>
  );
}
