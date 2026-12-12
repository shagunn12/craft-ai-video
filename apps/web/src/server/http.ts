import { randomUUID } from "node:crypto";
import { AccessError } from "./access";
export function success(data: unknown, status = 200, replayed = false) {
  const requestId = randomUUID();
  return Response.json(
    { data, meta: { requestId, replayed } },
    {
      status,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    },
  );
}
export function failure(error: unknown) {
  const known = error instanceof AccessError;
  const status = known ? error.status : 503;
  const requestId = randomUUID();
  return Response.json(
    {
      error: {
        code: known ? error.code : "SERVICE_UNAVAILABLE",
        message: known
          ? error.message
          : "The service is unavailable. Please retry.",
        retryable: status === 503,
      },
      meta: { requestId },
    },
    {
      status,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    },
  );
}
export function sameOrigin(request: Request) {
  if (
    request.headers.get("origin") !==
    new URL(process.env.BETTER_AUTH_URL!).origin
  )
    throw new AccessError(
      403,
      "INVALID_ORIGIN",
      "Request origin is not allowed.",
    );
}
export async function jsonBody(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new AccessError(415, "INVALID_CONTENT_TYPE", "JSON is required.");
  const reader = request.body?.getReader();
  if (!reader)
    throw new AccessError(422, "INVALID_BODY", "Request body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 262144) {
      await reader.cancel();
      throw new AccessError(
        413,
        "BODY_TOO_LARGE",
        "Request body exceeds the limit.",
      );
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new AccessError(422, "INVALID_JSON", "Invalid JSON.");
  }
}
