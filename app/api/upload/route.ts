import { NextRequest } from "next/server";
import { handleUpload } from "@/lib/upload";

export function POST(req: NextRequest) {
  return handleUpload(req, true);
}
