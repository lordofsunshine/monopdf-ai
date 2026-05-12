"use client";

import { Download } from "lucide-react";

type DownloadButtonProps = {
  url: string;
  fileName: string;
};

export function DownloadButton({ url, fileName }: DownloadButtonProps) {
  return (
    <a
      href={url}
      download={fileName}
      className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-neutral-950 px-4 text-sm font-medium text-white transition hover:bg-neutral-800 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
    >
      <Download className="h-4 w-4" />
      Download PDF
    </a>
  );
}
