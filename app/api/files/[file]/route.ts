import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { tempDir } from "@/lib/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = {
  params: Promise<{
    file: string;
  }>;
};

export async function GET(request: NextRequest, context: Params) {
  const { file } = await context.params;
  const decoded = decodeURIComponent(file);

  if (!/^[a-zA-Z0-9._-]+\.pdf$/.test(decoded)) {
    return NextResponse.json(
      {
        ok: false,
        error: "File not found",
      },
      { status: 404 },
    );
  }

  const filePath = path.join(tempDir(), decoded);
  const resolved = path.resolve(filePath);
  const root = path.resolve(tempDir());

  if (!resolved.startsWith(root)) {
    return NextResponse.json(
      {
        ok: false,
        error: "File not found",
      },
      { status: 404 },
    );
  }

  try {
    const buffer = await fs.readFile(resolved);
    const mode = request.nextUrl.searchParams.get("mode");
    const disposition = mode === "download" ? "attachment" : "inline";

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `${disposition}; filename="${decoded}"`,
        "Cache-Control": "private, max-age=0, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "File not found",
      },
      { status: 404 },
    );
  }
}
