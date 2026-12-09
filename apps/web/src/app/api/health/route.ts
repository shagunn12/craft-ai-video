import { getServerConfig } from "../../../server/config";
export const dynamic = "force-dynamic";
export function GET() {
  const config = getServerConfig();
  return Response.json(
    { service: "web", mode: config.mode, status: "alive", readyForJobs: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}
