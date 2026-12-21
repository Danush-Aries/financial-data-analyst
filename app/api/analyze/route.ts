import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { readJson } from "@/lib/requestBody";

import { handleUpload } from "@/lib/upload";

export function POST(req: NextRequest) {
  return handleUpload(req, false);
}

// Quick summary generation with Haiku
export async function PUT(req: NextRequest) {
  try {
    const result = await readJson(req);
    if (result.error) return result.error;
    const body = result.value;
    if (!body || typeof body !== "object" || !("fileContent" in body) || !("fileName" in body) ||
        typeof body.fileContent !== "string" || !body.fileContent.trim() ||
        typeof body.fileName !== "string" || !body.fileName.trim()) {
      return NextResponse.json({ error: "Invalid file summary request" }, { status: 400 });
    }
    const { fileContent, fileName } = body;
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) return NextResponse.json({ error: "Server API key is not configured" }, { status: 503 });
    const client = new Anthropic({ apiKey });

    // Use claude-haiku-4-5-20251001 for quick initial parsing/summarization
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      system: [
        {
          type: "text",
          text: "You are a financial data analyst. Provide a concise summary of the uploaded data in 3-5 bullet points. Focus on: number of records, key columns/metrics, date ranges if present, and what financial analysis is possible.",
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [
        {
          role: "user",
          content: `File: ${fileName}\n\nContent:\n${fileContent.slice(0, 4000)}`,
        },
      ],
    });

    const text = response.content.find((b) => b.type === "text");
    return NextResponse.json({ summary: text?.text ?? "" });
  } catch {
    return NextResponse.json(
      { error: "Summary failed" },
      { status: 500 }
    );
  }
}
