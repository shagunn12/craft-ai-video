import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { database } from "./database";
let instance: ReturnType<typeof createAuth> | undefined;
export function createAuth(provisioning = false) {
  const { db, client } = database();
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;
  if (!secret || secret.length < 32 || !baseURL)
    throw new Error(
      "Configure BETTER_AUTH_SECRET (32+ characters) and BETTER_AUTH_URL",
    );
  return betterAuth({
    database: mongodbAdapter(db, { client }),
    secret,
    baseURL,
    trustedOrigins: [new URL(baseURL).origin],
    emailAndPassword: {
      enabled: true,
      disableSignUp: !provisioning,
      autoSignIn: false,
      minPasswordLength: 12,
    },
    session: { cookieCache: { enabled: false } },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 30 },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const entry = await db.collection("access_allowlist").findOne({
              normalizedEmail: user.email.toLowerCase(),
              enabled: true,
            });
            if (!entry) return false;
            return { data: user };
          },
        },
      },
    },
  });
}
export function auth() {
  return (instance ??= createAuth());
}
