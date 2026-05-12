import pino from "pino";
import { NextRequest, NextResponse } from "next/server";
import { DocumentContent, GenerateRequestSchema } from "@/lib/document-schema";
import { generateDocument, repairDocument } from "@/lib/openrouter";
import { requestedPageLimit } from "@/lib/page-intent";
import {
  cleanupOldFiles,
  removeGeneratedFile,
  renderPdf,
  resultIsAcceptable,
} from "@/lib/pdf";
import { rateLimit } from "@/lib/rate-limit";
import { renderDocumentHtml } from "@/lib/render-html";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const logger = pino({ name: "generate-api" });

function clientIp(request: NextRequest) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

function userError(
  message = "PDF generation failed after a retry. Simplify the prompt or try again.",
) {
  return NextResponse.json(
    {
      ok: false,
      error: message,
    },
    { status: 400 },
  );
}

export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(clientIp(request))) {
      return NextResponse.json(
        {
          ok: false,
          error: "Too many requests. Please wait a moment and try again.",
        },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = GenerateRequestSchema.safeParse(body);

    if (!parsed.success) {
      return userError("Check the prompt length and selected document settings.");
    }

    await cleanupOldFiles();

    const pageLimit = requestedPageLimit(parsed.data);
    const maxPages = pageLimit ?? Number(process.env.MAX_PDF_PAGES ?? 16);
    let document: DocumentContent | null = null;
    let lastIssues: string[] = [];

    for (let generationAttempt = 0; generationAttempt < 2; generationAttempt += 1) {
      try {
        document = await generateDocument(parsed.data);
        break;
      } catch (error) {
        logger.warn(
          { error, generationAttempt: generationAttempt + 1 },
          "Document generation attempt failed",
        );
      }
    }

    if (!document) {
      return userError();
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const html = renderDocumentHtml(document, parsed.data, {
        compact: attempt > 0 || pageLimit === 1,
      });

      const result = await renderPdf(
        html,
        document.metadata?.suggestedFileName ?? document.title,
        document.title,
      );

      const sizeOk = result.size <= Number(process.env.MAX_PDF_SIZE_BYTES ?? 10 * 1024 * 1024);
      const pageOk = result.pages <= maxPages;

      lastIssues = [
        ...result.checks.issues,
        sizeOk ? "" : "PDF file is too large",
        pageOk ? "" : `PDF has ${result.pages} pages but must fit in ${maxPages}`,
      ].filter(Boolean);

      if (resultIsAcceptable(result) && pageOk) {
        return NextResponse.json({
          ok: true,
          fileName: result.fileName,
          downloadUrl: `/api/files/${encodeURIComponent(result.fileName)}?mode=download`,
          previewUrl: `/api/files/${encodeURIComponent(result.fileName)}?mode=inline`,
          pages: result.pages,
          checks: {
            layoutOk: result.checks.layoutOk,
            fontOk: result.checks.fontOk,
            overflowOk: result.checks.overflowOk,
          },
        });
      }

      await removeGeneratedFile(result.pdfPath);
      await removeGeneratedFile(result.screenshotPath);

      if (attempt < 2) {
        try {
          document = await repairDocument(parsed.data, document, lastIssues);
        } catch (error) {
          logger.warn({ error, lastIssues }, "AI repair failed, retrying compact layout");
        }
      }
    }

    logger.warn({ lastIssues }, "PDF validation failed");
    return userError();
  } catch (error) {
    logger.error({ error }, "PDF generation failed");
    return userError();
  }
}
