import { NextRequest, NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";

import { MAX_FILE_BYTES, readBody } from "./requestBody";

export async function handleUpload(req: NextRequest, allowCSV: boolean) {
  // Allow 64 KiB for multipart headers and boundaries.
  const result = await readBody(req, MAX_FILE_BYTES + 64 * 1024, body => body.formData());
  if (result.error) return result.error;
  const file = result.value.get("file");
  if (!(file instanceof File) || !file.size) {
    return NextResponse.json({ error: "A nonempty file is required" }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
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
