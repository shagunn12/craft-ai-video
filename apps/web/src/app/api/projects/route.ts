import { requireOwner, AccessError } from "../../../server/access";
import {
  createProject,
  listProjects,
  projectInput,
  ProjectError,
} from "../../../server/projects";
import { success, failure, sameOrigin, jsonBody } from "../../../server/http";
export const dynamic = "force-dynamic";
function mapped(error: unknown) {
  return error instanceof ProjectError
    ? new AccessError(error.status, error.code, error.message)
    : error;
}
export async function GET(request: Request) {
  try {
    const user = await requireOwner(request.headers);
    const query = new URL(request.url).searchParams;
    const limit = Number(query.get("limit") ?? 20);
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50 ||
      [...query.keys()].some((k) => !["limit", "cursor"].includes(k))
    )
      throw new AccessError(
        422,
        "INVALID_QUERY",
        "Invalid pagination parameters.",
      );
    return success(
      await listProjects(user.id, limit, query.get("cursor") ?? undefined),
    );
  } catch (error) {
    return failure(mapped(error));
  }
}
export async function POST(request: Request) {
  try {
    const user = await requireOwner(request.headers);
    sameOrigin(request);
    const parsed = projectInput.safeParse(await jsonBody(request));
    if (!parsed.success)
      throw new AccessError(
        422,
        "INVALID_PROJECT",
        "Enter a topic of 1–4000 characters and select a voice.",
      );
    const result = await createProject(
      user.id,
      request.headers.get("Idempotency-Key") ?? "",
      parsed.data,
    );
    return success(result.data, 201, result.replayed);
  } catch (error) {
    return failure(mapped(error));
  }
}
