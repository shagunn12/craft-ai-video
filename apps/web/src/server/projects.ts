import {
  createHash,
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { database } from "./database";
export const projectInput = z
  .object({
    topic: z
      .string()
      .trim()
      .min(1)
      .refine((v) => Array.from(v).length <= 4000),
    voicePresetId: z.enum(["male", "female"]),
  })
  .strict();
export class ProjectError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
type RecordDoc = { _id: string; ownerId: string; [key: string]: unknown };
const hash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export async function createProject(
  ownerId: string,
  requestKey: string,
  input: z.infer<typeof projectInput>,
) {
  if (!/^[\x20-\x7E]{16,128}$/.test(requestKey))
    throw new ProjectError(
      422,
      "INVALID_IDEMPOTENCY_KEY",
      "A 16–128 character Idempotency-Key is required.",
    );
  const { client, db } = database();
  const receipts = db.collection<RecordDoc>("command_receipts");
  const requestHash = hash(["POST", "/api/projects", input]);
  const replay = async () => {
    const r = await receipts.findOne({ ownerId, requestKey });
    if (!r) return null;
    if (r.requestHash !== requestHash)
      throw new ProjectError(
        409,
        "IDEMPOTENCY_KEY_REUSED",
        "This request key was used for different content.",
      );
    return { data: r.responseData, replayed: true };
  };
  const prior = await replay();
  if (prior) return prior;
  const session = client.startSession();
  try {
    return await session.withTransaction(async () => {
      const existing = await receipts.findOne(
        { ownerId, requestKey },
        { session },
      );
      if (existing) {
        if (existing.requestHash !== requestHash)
          throw new ProjectError(
            409,
            "IDEMPOTENCY_KEY_REUSED",
            "This request key was used for different content.",
          );
        return { data: existing.responseData, replayed: true };
      }
      const workspace = await db
        .collection<RecordDoc>("workspaces")
        .findOne({ ownerId }, { session });
      if (!workspace)
        throw new ProjectError(
          403,
          "WORKSPACE_MISSING",
          "Owner workspace has not been provisioned.",
        );
      const projectId = randomUUID(),
        draftId = randomUUID(),
        now = new Date();
      await db.collection<RecordDoc>("projects").insertOne(
        {
          _id: projectId,
          ownerId,
          workspaceId: workspace._id,
          format: "EXPLAINER",
          source: {
            kind: "TYPED",
            originalTopic: input.topic,
            categoryId: null,
          },
          displayTitle: Array.from(input.topic).slice(0, 120).join(""),
          draftId,
          latestRevisionId: null,
          latestReadyRevisionId: null,
          createdAt: now,
          updatedAt: now,
        },
        { session },
      );
      await db.collection<RecordDoc>("drafts").insertOne(
        {
          _id: draftId,
          ownerId,
          workspaceId: workspace._id,
          projectId,
          version: 1,
          voicePresetId: input.voicePresetId,
          voicePresetVersion: 1,
          catalogVersion: 1,
          storyboard: null,
          contentHash: hash({
            storyboard: null,
            voicePresetId: input.voicePresetId,
          }),
          approvalReady: false,
          validationErrors: [],
          lastApproval: null,
          createdAt: now,
          updatedAt: now,
        },
        { session },
      );
      const data = { projectId, draftId, draftVersion: 1 };
      await receipts.insertOne(
        {
          _id: randomUUID(),
          ownerId,
          requestKey,
          requestHash,
          operation: "CREATE_PROJECT",
          responseData: data,
          httpStatus: 201,
          completedAt: now,
        },
        { session },
      );
      return { data, replayed: false };
    });
  } catch (error) {
    const recovered = await replay();
    if (recovered) return recovered;
    throw error;
  } finally {
    await session.endSession();
  }
}
function sign(value: string) {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET!)
    .update(value)
    .digest("base64url");
}
export async function listProjects(
  ownerId: string,
  limit = 20,
  cursor?: string,
) {
  const { db } = database();
  let boundary = {};
  if (cursor) {
    try {
      const [body, signature] = cursor.split(".");
      if (!body || !signature) throw Error();
      const a = Buffer.from(signature),
        b = Buffer.from(sign(body));
      if (a.length !== b.length || !timingSafeEqual(a, b)) throw Error();
      const decoded = JSON.parse(Buffer.from(body, "base64url").toString());
      if (
        decoded.ownerId !== ownerId ||
        typeof decoded.id !== "string" ||
        !Number.isFinite(Date.parse(decoded.date))
      )
        throw Error();
      const date = new Date(decoded.date);
      boundary = {
        $or: [
          { createdAt: { $lt: date } },
          { createdAt: date, _id: { $lt: decoded.id } },
        ],
      };
    } catch {
      throw new ProjectError(422, "INVALID_CURSOR", "Invalid project cursor.");
    }
  }
  const rows = await db
    .collection<RecordDoc>("projects")
    .find({ ownerId, ...boundary })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .toArray();
  const more = rows.length > limit;
  const items = rows.slice(0, limit).map((p) => ({
    id: p._id,
    title: p.displayTitle,
    createdAt: (p.createdAt as Date).toISOString(),
    stage: "Draft",
  }));
  const last = items.at(-1);
  const body = last
    ? Buffer.from(
        JSON.stringify({ ownerId, id: last.id, date: last.createdAt }),
      ).toString("base64url")
    : "";
  return { items, nextCursor: more ? `${body}.${sign(body)}` : null };
}
export async function projectDetail(ownerId: string, id: string) {
  const { db } = database();
  const p = await db
    .collection<RecordDoc>("projects")
    .findOne({ _id: id, ownerId });
  if (!p) return null;
  const draft = await db
    .collection<RecordDoc>("drafts")
    .findOne({ _id: p.draftId as string, projectId: id, ownerId });
  if (!draft) return null;
  return {
    id: p._id,
    title: p.displayTitle as string,
    topic: (p.source as { originalTopic: string }).originalTopic,
    draft: {
      id: draft._id,
      version: draft.version,
      voicePresetId: draft.voicePresetId as string,
      storyboard: draft.storyboard,
      approvalReady: draft.approvalReady,
    },
  };
}
