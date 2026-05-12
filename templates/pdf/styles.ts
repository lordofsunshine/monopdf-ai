import type { StylePreset } from "@/lib/document-schema";

type PdfStyleOptions = {
  preset: StylePreset;
  fontFamily: string;
  direction: "ltr" | "rtl";
  compact?: boolean;
};

const presetValues: Record<
  StylePreset,
  {
    heading: string;
    body: string;
    line: string;
    titleSize: string;
    sectionGap: string;
    accent: string;
    serif: boolean;
  }
> = {
  minimal: {
    heading: "#111111",
    body: "#262626",
    line: "#e6e6e6",
    titleSize: "31pt",
    sectionGap: "18px",
    accent: "#0a0a0a",
    serif: false,
  },
  business: {
    heading: "#0f0f0f",
    body: "#242424",
    line: "#d9d9d9",
    titleSize: "28pt",
    sectionGap: "15px",
    accent: "#1f1f1f",
    serif: false,
  },
  editorial: {
    heading: "#080808",
    body: "#252525",
    line: "#dedede",
    titleSize: "34pt",
    sectionGap: "20px",
    accent: "#111111",
    serif: true,
  },
  academic: {
    heading: "#111111",
    body: "#2a2a2a",
    line: "#dddddd",
    titleSize: "29pt",
    sectionGap: "16px",
    accent: "#181818",
    serif: true,
  },
  resume: {
    heading: "#0a0a0a",
    body: "#262626",
    line: "#dcdcdc",
    titleSize: "30pt",
    sectionGap: "13px",
    accent: "#111111",
    serif: false,
  },
  checklist: {
    heading: "#101010",
    body: "#262626",
    line: "#d8d8d8",
    titleSize: "28pt",
    sectionGap: "12px",
    accent: "#0f0f0f",
    serif: false,
  },
};

export function getPdfCss({
  preset,
  fontFamily,
  direction,
  compact,
}: PdfStyleOptions) {
  const v = presetValues[preset];
  const baseSize = compact ? "10pt" : "10.8pt";
  const sectionGap = compact ? "10px" : v.sectionGap;
  const titleSize = compact ? "26pt" : v.titleSize;
  const headingFont = v.serif
    ? `"Noto Serif", Georgia, ${fontFamily}`
    : fontFamily;

  return `
    @page {
      size: A4;
      margin: 18mm 18mm 20mm;
    }

    * {
      box-sizing: border-box;
    }

    html {
      color: ${v.body};
      font-family: ${fontFamily};
      font-size: ${baseSize};
      line-height: ${compact ? "1.45" : "1.58"};
      direction: ${direction};
      background: #ffffff;
    }

    body {
      margin: 0;
      background: #ffffff;
      color: ${v.body};
    }

    .document {
      width: 100%;
    }

    .topline {
      display: flex;
      justify-content: space-between;
      gap: 18px;
      padding-bottom: 14px;
      margin-bottom: 26px;
      border-bottom: 1px solid ${v.line};
      color: #777777;
      font-size: 8.8pt;
      letter-spacing: 0;
      text-transform: uppercase;
    }

    .title {
      margin: 0;
      color: ${v.heading};
      font-family: ${headingFont};
      font-size: ${titleSize};
      line-height: 1.04;
      font-weight: 720;
      letter-spacing: 0;
    }

    .subtitle {
      max-width: 92%;
      margin: 12px 0 0;
      color: #555555;
      font-size: ${compact ? "11pt" : "12pt"};
      line-height: 1.45;
    }

    .summary {
      margin: 26px 0 24px;
      padding: 14px 0 14px 18px;
      border-left: 2px solid ${v.accent};
      color: #2d2d2d;
      font-size: ${compact ? "10.2pt" : "11pt"};
      break-inside: avoid;
    }

    .section {
      margin: 0 0 ${sectionGap};
      padding-top: 2px;
      break-inside: avoid;
    }

    .section h2,
    .section h3,
    .section h4 {
      margin: 0 0 8px;
      color: ${v.heading};
      font-family: ${headingFont};
      font-weight: 690;
      letter-spacing: 0;
    }

    .section h2 {
      font-size: ${compact ? "15pt" : "17pt"};
      line-height: 1.18;
      padding-top: 4px;
    }

    .section h3 {
      font-size: ${compact ? "13pt" : "14.5pt"};
      line-height: 1.22;
    }

    .section p {
      margin: 0 0 8px;
    }

    ul {
      margin: 8px 0 0;
      padding: 0;
      list-style: none;
    }

    li {
      position: relative;
      margin: 0 0 6px;
      padding-left: ${direction === "rtl" ? "0" : "18px"};
      padding-right: ${direction === "rtl" ? "18px" : "0"};
    }

    li::before {
      content: "";
      position: absolute;
      top: 0.72em;
      ${direction === "rtl" ? "right" : "left"}: 0;
      width: 5px;
      height: 5px;
      border: 1px solid ${v.accent};
      border-radius: 50%;
    }

    .checklist li::before {
      top: 0.36em;
      width: 10px;
      height: 10px;
      border-radius: 2px;
      background: transparent;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 4px;
      table-layout: fixed;
      page-break-inside: auto;
      font-size: ${compact ? "8.7pt" : "9.3pt"};
    }

    th,
    td {
      border-bottom: 1px solid ${v.line};
      padding: ${compact ? "5px 6px" : "7px 8px"};
      text-align: ${direction === "rtl" ? "right" : "left"};
      vertical-align: top;
      overflow-wrap: anywhere;
    }

    th {
      color: #111111;
      font-weight: 680;
      background: #f7f7f7;
    }

    .callout {
      margin-top: 10px;
      padding: 10px 12px;
      border: 1px solid ${v.line};
      border-left: ${direction === "rtl" ? "1px solid " + v.line : "3px solid " + v.accent};
      border-right: ${direction === "rtl" ? "3px solid " + v.accent : "1px solid " + v.line};
      color: #252525;
      background: #fafafa;
      break-inside: avoid;
    }

    .footer-note {
      margin-top: 26px;
      padding-top: 12px;
      border-top: 1px solid ${v.line};
      color: #777777;
      font-size: 8.6pt;
    }

    .mono {
      font-family: "Noto Sans Mono", "SFMono-Regular", Consolas, monospace;
    }
  `;
}
