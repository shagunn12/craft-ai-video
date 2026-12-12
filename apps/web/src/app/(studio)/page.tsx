import { getServerConfig } from "../../server/config";
import { Dashboard } from "../../components/studio";
export const dynamic = "force-dynamic";
export default function Home() {
  getServerConfig();
  return <Dashboard />;
}
