import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { database } from "./database";
import { readConfig } from "@craft/config";
export class AccessError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function requireOwner(requestHeaders: Headers) {
  if (readConfig(process.env, "web").mode !== "connected")
    throw new AccessError(
      503,
      "NOT_CONNECTED",
      "Persistent projects require connected mode.",
    );
  const session = await auth().api.getSession({ headers: requestHeaders });
  if (!session)
    throw new AccessError(401, "UNAUTHENTICATED", "Please sign in.");
  const { db } = database();
  if (
    !(await db.collection("access_allowlist").findOne({
      normalizedEmail: session.user.email.toLowerCase(),
      enabled: true,
    }))
  )
    throw new AccessError(
      403,
      "ACCESS_DISABLED",
      "Your workspace access is disabled.",
    );
  return session.user;
}
export async function pageOwner() {
  if (readConfig(process.env, "web").mode === "fixture") return null;
  try {
    return await requireOwner(await headers());
  } catch (error) {
    if (error instanceof AccessError) redirect("/sign-in");
    throw error;
  }
}
