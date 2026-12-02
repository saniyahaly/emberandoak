import "server-only";
import { NextResponse, type NextRequest } from "next/server";

const MAX_BODY_BYTES = 32 * 1024;

export function requestOrigin(request: NextRequest) {
  const { hostname, protocol, port, origin } = request.nextUrl;
  const host = request.headers.get("host");
  // NextURL normalizes IP loopback addresses while browsers retain the literal host.
  if (hostname === "localhost" && host && /^(?:127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host)) {
    const address = `${protocol}//${host}`;
    if (URL.canParse(address)) {
      const loopback = new URL(address);
      if (loopback.port === port) return loopback.origin;
    }
  }
  return origin;
}

export async function mutationRejection(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (origin ? origin !== requestOrigin(request) : site === "cross-site" || site === "same-site") {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const oversized = () => NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return oversized();
  const reader = request.clone().body?.getReader();
  if (!reader) return;
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {});
        return oversized();
      }
    }
  } catch {
    return NextResponse.json({ error: "Unable to read request body." }, { status: 400 });
  } finally {
    reader.releaseLock();
  }
}
