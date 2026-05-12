"use client";

import { Check, Loader2 } from "lucide-react";

const labels = [
  "Analyzing prompt",
  "Creating document structure",
  "Rendering PDF",
  "Checking layout",
  "Ready",
];

type GenerationProgressProps = {
  stage: number;
  loading: boolean;
};

export function GenerationProgress({ stage, loading }: GenerationProgressProps) {
  return (
    <div className="grid gap-2">
      {labels.map((label, index) => {
        const done = index < stage || (!loading && stage === labels.length - 1);
        const active = loading && index === stage;

        return (
          <div
            key={label}
            className="flex items-center gap-3 text-sm text-neutral-500 dark:text-neutral-400"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-800 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100">
              {done ? (
                <Check className="h-3.5 w-3.5" />
              ) : active ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-neutral-300 dark:bg-neutral-700" />
              )}
            </span>
            <span
              className={
                done || active
                  ? "font-medium text-neutral-950 dark:text-neutral-50"
                  : ""
              }
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
