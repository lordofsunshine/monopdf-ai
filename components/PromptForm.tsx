"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Moon, Sparkles, Sun } from "lucide-react";
import { GenerationProgress } from "@/components/GenerationProgress";
import { PdfPreview } from "@/components/PdfPreview";
import {
  documentTypes,
  languages,
  stylePresets,
  type DocumentType,
  type Language,
  type StylePreset,
} from "@/lib/document-schema";

type GenerateSuccess = {
  ok: true;
  fileName: string;
  downloadUrl: string;
  previewUrl: string;
  pages: number;
  checks: {
    layoutOk: boolean;
    fontOk: boolean;
    overflowOk: boolean;
  };
};

type GenerateError = {
  ok: false;
  error: string;
};

const documentLabels: Record<DocumentType, string> = {
  business: "Proposal",
  resume: "Resume",
  report: "Report",
  checklist: "Checklist",
  academic: "Study notes",
  custom: "Custom",
};

const languageLabels: Record<Language, string> = {
  auto: "Auto",
  ru: "Russian",
  en: "English",
  de: "German",
  fr: "French",
  es: "Spanish",
  zh: "Chinese",
  ja: "Japanese",
  ko: "Korean",
  ar: "Arabic",
  he: "Hebrew",
  hi: "Hindi",
};

const styleLabels: Record<StylePreset, string> = {
  minimal: "Minimal",
  business: "Business",
  editorial: "Editorial",
  academic: "Academic",
  resume: "Resume",
  checklist: "Checklist",
};

const maxPromptChars = 120000;

function initialTheme() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.localStorage.getItem("monopdf-theme") === "dark";
}

export function PromptForm() {
  const [prompt, setPrompt] = useState(
    "Create a polished one-page resume for a full-stack developer with React, Node.js, TypeScript, and AI integration experience.",
  );
  const [documentType, setDocumentType] = useState<DocumentType>("resume");
  const [language, setLanguage] = useState<Language>("en");
  const [stylePreset, setStylePreset] = useState<StylePreset>("minimal");
  const [length, setLength] = useState<"short" | "medium" | "long">("medium");
  const [improvePrompt, setImprovePrompt] = useState(true);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [result, setResult] = useState<GenerateSuccess | null>(null);
  const [error, setError] = useState("");
  const [dark, setDark] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    window.localStorage.setItem("monopdf-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    if (!loading) {
      return;
    }

    const intervals = [600, 1800, 3300, 5200];
    const timers = intervals.map((delay, index) =>
      window.setTimeout(() => setStage(index + 1), delay),
    );

    return () => timers.forEach(window.clearTimeout);
  }, [loading]);

  const canSubmit = useMemo(() => prompt.trim().length >= 4 && !loading, [prompt, loading]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStage(0);
    setError("");
    setResult(null);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          documentType,
          language,
          stylePreset,
          pageFormat: "A4",
          length,
          improvePrompt,
        }),
      });

      const data = (await response.json()) as GenerateSuccess | GenerateError;

      if (!response.ok || !data.ok) {
        throw new Error(data.ok ? "Generation failed" : data.error);
      }

      setStage(4);
      setResult(data);
    } catch (currentError) {
      setError(
        currentError instanceof Error
          ? currentError.message
          : "PDF generation failed after a retry. Simplify the prompt or try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
      <section className="rounded-md border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase text-neutral-500 dark:text-neutral-400">
              MonoPDF AI
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-normal text-neutral-950 dark:text-neutral-50">
              Beautiful PDFs from prompts
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setDark((value) => !value)}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-white text-neutral-900 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:hover:bg-neutral-900"
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <form onSubmit={onSubmit} className="grid gap-4">
          <label className="grid gap-2">
            <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
              Prompt
            </span>
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              className="min-h-40 resize-y rounded-md border border-neutral-300 bg-white px-3 py-3 text-sm leading-6 text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:focus:border-neutral-200"
              maxLength={maxPromptChars}
              placeholder="Example: create a one-page proposal for a SaaS product..."
            />
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {prompt.length.toLocaleString("en-US")} / {maxPromptChars.toLocaleString("en-US")}
            </span>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Document type
              </span>
              <select
                value={documentType}
                onChange={(event) => setDocumentType(event.target.value as DocumentType)}
                className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:focus:border-neutral-200"
              >
                {documentTypes.map((type) => (
                  <option key={type} value={type}>
                    {documentLabels[type]}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Language
              </span>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value as Language)}
                className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:focus:border-neutral-200"
              >
                {languages.map((item) => (
                  <option key={item} value={item}>
                    {languageLabels[item]}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                PDF style
              </span>
              <select
                value={stylePreset}
                onChange={(event) => setStylePreset(event.target.value as StylePreset)}
                className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:focus:border-neutral-200"
              >
                {stylePresets.map((style) => (
                  <option key={style} value={style}>
                    {styleLabels[style]}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-2">
              <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                Length
              </span>
              <select
                value={length}
                onChange={(event) =>
                  setLength(event.target.value as "short" | "medium" | "long")
                }
                className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50 dark:focus:border-neutral-200"
              >
                <option value="short">Short</option>
                <option value="medium">Medium</option>
                <option value="long">Detailed</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-3 text-sm text-neutral-700 dark:text-neutral-300">
            <input
              type="checkbox"
              checked={improvePrompt}
              onChange={(event) => setImprovePrompt(event.target.checked)}
              className="h-4 w-4 accent-neutral-950 dark:accent-neutral-100"
            />
            Improve prompt before generation
          </label>

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-neutral-950 px-4 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-neutral-50 dark:text-neutral-950 dark:hover:bg-neutral-200"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? "Creating PDF" : "Create PDF"}
          </button>

          {error ? (
            <div className="rounded-md border border-neutral-300 bg-neutral-50 px-3 py-3 text-sm text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
              {error}
            </div>
          ) : null}
        </form>

        <div className="mt-6 border-t border-neutral-200 pt-5 dark:border-neutral-800">
          <GenerationProgress stage={stage} loading={loading} />
        </div>
      </section>

      <PdfPreview
        previewUrl={result?.previewUrl}
        downloadUrl={result?.downloadUrl}
        fileName={result?.fileName}
        pages={result?.pages}
      />
    </div>
  );
}
