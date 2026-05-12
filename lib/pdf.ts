import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { checksPassed, RenderChecks, validateRender } from "@/lib/validate-render";

export type PdfResult = {
  fileName: string;
  pdfPath: string;
  screenshotPath: string;
  pages: number;
  size: number;
  checks: RenderChecks;
};

export function tempDir() {
  return process.env.TEMP_FILES_DIR
    ? path.resolve(process.env.TEMP_FILES_DIR)
    : path.join(process.cwd(), ".tmp");
}

export function safeFileBase(value: string) {
  const withoutExtension = value.replace(/\.pdf$/i, "");
  const slug = withoutExtension
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 58);

  return slug || "monopdf";
}

export async function ensureTempDir() {
  await fs.mkdir(tempDir(), { recursive: true });
}

export async function cleanupOldFiles() {
  await ensureTempDir();

  const retentionHours = Number(process.env.PDF_RETENTION_HOURS ?? 12);
  const maxAge = retentionHours * 60 * 60 * 1000;
  const now = Date.now();
  const entries = await fs.readdir(tempDir(), { withFileTypes: true });

  await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const filePath = path.join(tempDir(), entry.name);
        const stat = await fs.stat(filePath);
        if (now - stat.mtimeMs > maxAge) {
          await fs.unlink(filePath).catch(() => undefined);
        }
      }),
  );
}

function pageCount(buffer: Buffer) {
  const text = buffer.toString("latin1");
  const matches = text.match(/\/Type\s*\/Page\b/g);
  return Math.max(1, matches?.length ?? 1);
}

export async function removeGeneratedFile(filePath: string) {
  await fs.unlink(filePath).catch(() => undefined);
}

export async function renderPdf(
  html: string,
  fileBase: string,
  footerTitle: string,
): Promise<PdfResult> {
  await ensureTempDir();

  const id = crypto.randomUUID();
  const base = `${id}-${safeFileBase(fileBase)}`;
  const fileName = `${base}.pdf`;
  const pdfPath = path.join(tempDir(), fileName);
  const screenshotPath = path.join(tempDir(), `${base}.png`);
  const browser = await chromium.launch({
    headless: true,
    args: ["--disable-dev-shm-usage"],
  });

  try {
    const page = await browser.newPage({
      viewport: {
        width: 794,
        height: 1123,
      },
      deviceScaleFactor: 1,
    });

    await page.setContent(html, { waitUntil: "networkidle" });
    const checks = await validateRender(page);

    await page.screenshot({
      path: screenshotPath,
      fullPage: false,
      type: "png",
    });

    await page.pdf({
      path: pdfPath,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: {
        top: "18mm",
        right: "18mm",
        bottom: "20mm",
        left: "18mm",
      },
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="width:100%;font-family:Arial,sans-serif;font-size:8px;color:#777;padding:0 18mm;display:flex;justify-content:space-between;"><span>${footerTitle.replace(/[<>&"]/g, "")}</span><span><span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`,
    });

    const buffer = await fs.readFile(pdfPath);
    const size = buffer.byteLength;

    return {
      fileName,
      pdfPath,
      screenshotPath,
      pages: pageCount(buffer),
      size,
      checks,
    };
  } catch (error) {
    await removeGeneratedFile(pdfPath);
    await removeGeneratedFile(screenshotPath);
    throw error;
  } finally {
    await browser.close();
  }
}

export function resultIsAcceptable(result: PdfResult) {
  const maxSize = Number(process.env.MAX_PDF_SIZE_BYTES ?? 10 * 1024 * 1024);
  const maxPages = Number(process.env.MAX_PDF_PAGES ?? 16);
  return checksPassed(result.checks) && result.size <= maxSize && result.pages <= maxPages;
}
