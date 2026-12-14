import { NextRequest, NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";

const MAX_BYTES = 10 * 1024 * 1024;

export async function handleUpload(req: NextRequest, allowCSV: boolean) {
  // Reject clearly oversized requests before buffering multipart data.
  // Deployments must also limit chunked uploads at their reverse proxy.
  if (Number(req.headers.get("content-length")) > MAX_BYTES + 64 * 1024) {
    return NextResponse.json({ error: "Request too large" }, { status: 413 });
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || !file.size) {
    return NextResponse.json({ error: "A nonempty file is required" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds 10 MiB" }, { status: 413 });
  }

  if (allowCSV && /\.csv$/i.test(file.name)) {
    return NextResponse.json({
      fileType: "csv",
      fileName: file.name,
      size: file.size,
      message: "CSV files are parsed client-side. Use the fileParser utility.",
    });
  }
  if (!/\.pdf$/i.test(file.name)) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
  }
  const parser = new PDFParse({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const { text } = await parser.getText({ pageJoiner: "" });
    if (!text.trim()) {
      return NextResponse.json({ error: "PDF contains no readable text" }, { status: 422 });
    }
    return NextResponse.json({ text, fileType: "pdf", fileName: file.name });
  } catch {
    return NextResponse.json({ error: "Cannot extract text from this PDF" }, { status: 422 });
  } finally {
    await parser.destroy();
  }
}
