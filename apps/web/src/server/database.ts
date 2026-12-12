import { MongoClient } from "mongodb";
const globalDb = globalThis as typeof globalThis & { craftMongo?: MongoClient };
export function database() {
  const uri = process.env.MONGODB_URI;
  const name = process.env.MONGODB_DATABASE;
  if (!uri || !name) throw new Error("MongoDB configuration missing");
  const client = (globalDb.craftMongo ??= new MongoClient(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
  }));
  return { client, db: client.db(name) };
}
export async function ensureIndexes() {
  const { db } = database();
  await Promise.all([
    db
      .collection("access_allowlist")
      .createIndex({ normalizedEmail: 1 }, { unique: true }),
    db.collection("workspaces").createIndex({ ownerId: 1 }, { unique: true }),
    db
      .collection("projects")
      .createIndex({ ownerId: 1, createdAt: -1, _id: -1 }),
    db.collection("drafts").createIndex({ projectId: 1 }, { unique: true }),
    db
      .collection("command_receipts")
      .createIndex({ ownerId: 1, requestKey: 1 }, { unique: true }),
    db.collection("user").createIndex({ email: 1 }, { unique: true }),
    db.collection("session").createIndex({ token: 1 }, { unique: true }),
  ]);
}
