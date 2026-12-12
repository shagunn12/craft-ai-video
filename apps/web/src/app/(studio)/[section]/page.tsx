import { notFound } from "next/navigation";
import { SectionPage } from "../../../components/studio";
import { getServerConfig } from "../../../server/config";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  getServerConfig();
  const { section } = await params;
  if (
    !["projects", "saved-ideas", "schedule", "settings", "new"].includes(
      section,
    )
  )
    notFound();
  return <SectionPage section={section} />;
}
