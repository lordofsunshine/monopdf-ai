import fs from "node:fs";
import path from "node:path";
import type { Language } from "@/lib/document-schema";

type FontPlan = {
  css: string;
  family: string;
  direction: "ltr" | "rtl";
};

const fontRoot = path.join(process.cwd(), "public", "fonts");

const fontFiles: Record<string, string> = {
  "Noto Sans": "NotoSans-Regular.ttf",
  "Noto Sans Bold": "NotoSans-Bold.ttf",
  "Noto Serif": "NotoSerif-Regular.ttf",
  "Noto Sans Mono": "NotoSansMono-Regular.ttf",
  "Noto Sans Arabic": "NotoSansArabic-Regular.ttf",
  "Noto Sans Hebrew": "NotoSansHebrew-Regular.ttf",
  "Noto Sans Devanagari": "NotoSansDevanagari-Regular.ttf",
  "Noto Sans Bengali": "NotoSansBengali-Regular.ttf",
  "Noto Sans CJK SC": "NotoSansCJKsc-Regular.otf",
  "Noto Sans CJK JP": "NotoSansCJKjp-Regular.otf",
  "Noto Sans CJK KR": "NotoSansCJKkr-Regular.otf",
};

function face(family: string, weight = 400) {
  const file = fontFiles[family];
  if (!file) {
    return "";
  }

  const fullPath = path.join(fontRoot, file);
  if (!fs.existsSync(fullPath)) {
    return "";
  }

  const url = `file:///${fullPath.replaceAll("\\", "/")}`;

  return `@font-face{font-family:"${family.replace(" Bold", "")}";src:url("${url}") format("${file.endsWith(".otf") ? "opentype" : "truetype"}");font-weight:${weight};font-style:normal;font-display:swap;}`;
}

export function resolveFonts(language: Language | string, contentLanguage?: string): FontPlan {
  const value = `${language} ${contentLanguage ?? ""}`.toLowerCase();
  const isRtl = /\b(ar|arabic|he|hebrew|iw)\b/.test(value);
  const isArabic = /\b(ar|arabic)\b/.test(value);
  const isHebrew = /\b(he|hebrew|iw)\b/.test(value);
  const isHindi = /\b(hi|hindi|devanagari)\b/.test(value);
  const isBengali = /\b(bn|bengali|bangla)\b/.test(value);
  const isCjk = /\b(zh|chinese|ja|japanese|ko|korean)\b/.test(value);

  const families = [
    isArabic ? '"Noto Sans Arabic"' : "",
    isHebrew ? '"Noto Sans Hebrew"' : "",
    isHindi ? '"Noto Sans Devanagari"' : "",
    isBengali ? '"Noto Sans Bengali"' : "",
    isCjk ? '"Noto Sans CJK SC", "Noto Sans CJK JP", "Noto Sans CJK KR"' : "",
    '"Noto Sans"',
    "Arial",
    "sans-serif",
  ].filter(Boolean);

  const css = [
    face("Noto Sans"),
    face("Noto Sans Bold", 700),
    face("Noto Serif"),
    face("Noto Sans Mono"),
    face("Noto Sans Arabic"),
    face("Noto Sans Hebrew"),
    face("Noto Sans Devanagari"),
    face("Noto Sans Bengali"),
    face("Noto Sans CJK SC"),
    face("Noto Sans CJK JP"),
    face("Noto Sans CJK KR"),
  ].join("");

  return {
    css,
    family: families.join(", "),
    direction: isRtl ? "rtl" : "ltr",
  };
}
