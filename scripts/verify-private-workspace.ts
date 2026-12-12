import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { database } = await import("../apps/web/src/server/database");
const { projectDetail, listProjects } =
  await import("../apps/web/src/server/projects");
const { client, db } = database();
const origin = "http://localhost:3000";
const credentials = await readFile(".local/owner-credentials.txt", "utf8");
const email = credentials.match(/Email: (.+)/)![1];
const password = credentials.match(/Password: (.+)/)![1];
let cookie = "";
const key = randomUUID();
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  extra = {},
) {
  return fetch(origin + path, {
    method,
    headers: {
      Origin: origin,
      Cookie: cookie,
      "Content-Type": "application/json",
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
}
try {
  assert.equal((await request("/api/projects")).status, 401);
  assert.equal((await request("/")).status, 307);
  assert.ok(
    !(
      await request("/api/auth/sign-up/email", "POST", {
        email: "outsider@example.com",
        password: "unavailable-password",
        name: "Test",
      })
    ).ok,
  );
  const login = await request("/api/auth/sign-in/email", "POST", {
    email,
    password,
  });
  assert.equal(login.status, 200);
  cookie = login.headers
    .getSetCookie()
    .map((v) => v.split(";")[0])
    .join("; ");
  assert.ok(cookie);
  const headers = { "Idempotency-Key": key };
  assert.equal(
    (
      await request(
        "/api/projects",
        "POST",
        { topic: " \n ", voicePresetId: "male" },
        headers,
      )
    ).status,
    422,
  );
  const input = {
    topic: "Integration verification — disposable project",
    voicePresetId: "male",
  };
  assert.equal(
    (
      await request("/api/projects", "POST", input, {
        ...headers,
        Origin: "https://invalid.example",
      })
    ).status,
    403,
  );
  const created = await request("/api/projects", "POST", input, headers);
  assert.equal(created.status, 201);
  const payload = await created.json();
  const id = payload.data.projectId;
  const replay = await request("/api/projects", "POST", input, headers);
  assert.equal(replay.status, 201);
  const replayed = await replay.json();
  assert.equal(replayed.data.projectId, id);
  assert.equal(replayed.meta.replayed, true);
  assert.equal(
    (
      await request(
        "/api/projects",
        "POST",
        { ...input, topic: "Changed" },
        headers,
      )
    ).status,
    409,
  );
  assert.equal(
    await db.collection("drafts").countDocuments({ projectId: id }),
    1,
  );
  assert.equal((await request(`/api/projects/${id}`)).status, 200);
  const list = await (await request("/api/projects")).json();
  assert.ok(list.data.items.some((p: { id: string }) => p.id === id));
  assert.equal(await projectDetail("different-owner", id), null);
  assert.equal((await listProjects("different-owner")).items.length, 0);
  assert.equal((await request("/api/auth/sign-out", "POST", {})).status, 200);
  assert.equal((await request("/api/projects")).status, 401);
  console.log(
    "PASS: private routes, sign-in/out, blocked signup, validation, origin, persistence, idempotency and owner isolation.",
  );
} finally {
  const receipt = await db
    .collection("command_receipts")
    .findOne({ requestKey: key });
  if (receipt) {
    const id = receipt.responseData.projectId;
    await db
      .collection("drafts")
      .deleteMany({ projectId: id, ownerId: receipt.ownerId });
    await db
      .collection("projects")
      .deleteOne({ _id: id, ownerId: receipt.ownerId });
    await db.collection("command_receipts").deleteOne({ _id: receipt._id });
  }
  if (cookie) await request("/api/auth/sign-out", "POST", {});
  await client.close();
}
