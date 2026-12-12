import { config } from "dotenv";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
config({ path: ".env.local", quiet: true });
const { database, ensureIndexes } =
  await import("../apps/web/src/server/database");
const { createAuth } = await import("../apps/web/src/server/auth");
const email = "owner@example.com";
const { client, db } = database();
try {
  await ensureIndexes();
  await db.collection("access_allowlist").updateOne(
    { normalizedEmail: email },
    {
      $setOnInsert: {
        normalizedEmail: email,
        enabled: true,
        provisionedBy: "local-cli",
        disabledAt: null,
      },
    },
    { upsert: true },
  );
  const allowed = await db
    .collection("access_allowlist")
    .findOne({ normalizedEmail: email, enabled: true });
  if (!allowed)
    throw Error("Owner access disabled; not re-enabling automatically");
  let user = await db.collection("user").findOne({ email });
  if (!user) {
    const password = randomBytes(24).toString("base64url");
    await mkdir(".local", { recursive: true, mode: 0o700 });
    await writeFile(
      ".local/owner-credentials.txt",
      `Email: ${email}\nPassword: ${password}\n`,
      { mode: 0o600, flag: "wx" },
    );
    const result = await createAuth(true).api.signUpEmail({
      body: { email, password, name: "Studio owner" },
    });
    user = await db.collection("user").findOne({ email });
    if (!result.user || !user) throw Error("Provisioning failed");
    console.log(
      "Owner created. Credentials saved privately in .local/owner-credentials.txt",
    );
  }
  const ownerId = String(user._id);
  await db.collection<{ _id: string; ownerId: string }>("workspaces").updateOne(
    { ownerId },
    {
      $setOnInsert: {
        _id: randomUUID(),
        ownerId,
        version: 1,
        preferences: { lastVoicePresetId: "male", timeZone: "Asia/Kolkata" },
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
  console.log(
    "Owner workspace and indexes ready. Existing password unchanged.",
  );
} catch {
  console.error(
    "Provisioning failed; no credentials printed. Check local configuration and database permissions.",
  );
  process.exitCode = 1;
} finally {
  await client.close();
}
