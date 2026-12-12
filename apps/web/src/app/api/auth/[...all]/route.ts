import { auth } from "../../../../server/auth";
import { readConfig } from "@craft/config";
export const dynamic = "force-dynamic";
async function handle(request: Request) {
  if (readConfig(process.env, "web").mode !== "connected")
    return Response.json(
      { error: "Authentication requires connected mode" },
      { status: 503 },
    );
  return auth().handler(request);
}
export { handle as GET, handle as POST };
