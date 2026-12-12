import { requireOwner, AccessError } from "../../../../server/access";
import { projectDetail } from "../../../../server/projects";
import { success, failure } from "../../../../server/http";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireOwner(request.headers);
    const { id } = await params;
    const project = await projectDetail(user.id, id);
    if (!project) throw new AccessError(404, "NOT_FOUND", "Project not found.");
    return success(project);
  } catch (error) {
    return failure(error);
  }
}
