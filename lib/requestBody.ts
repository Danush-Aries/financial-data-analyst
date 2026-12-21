import { NextResponse } from "next/server";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

// Count bytes before handing them to a buffering parser, including for chunked requests.
export async function readBody<T>(req: Request, limit: number, parse: (body: Response) => Promise<T>) {
  // The request may still be in flight. Don't reuse its socket for the next request.
  const tooLarge = () => NextResponse.json(
    { error: "Request too large" },
    { status: 413, headers: { Connection: "close" } }
  );
  if (Number(req.headers.get("content-length")) > limit) return { error: tooLarge() };

  let size = 0;
  const stream = req.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.byteLength;
      if (size > limit) throw new Error("Request too large");
      controller.enqueue(chunk);
    },
  }), { preventCancel: true });
  try {
    const value = await parse(new Response(stream, { headers: req.headers }));
    return { value };
  } catch {
    return { error: size > limit ? tooLarge() :
      NextResponse.json({ error: "Invalid request body" }, { status: 400 }) };
  }
}

export async function readJson(req: Request) {
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return { error: NextResponse.json({ error: "Expected JSON" }, { status: 415 }) };
  }
  return readBody<unknown>(req, 2 * MAX_FILE_BYTES, body => body.json());
}
