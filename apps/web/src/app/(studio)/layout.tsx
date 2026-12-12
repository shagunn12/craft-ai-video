import { StudioShell } from "../../components/studio";
import { pageOwner } from "../../server/access";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const owner = await pageOwner();
  return (
    <StudioShell connected={Boolean(owner)} email={owner?.email}>
      {children}
    </StudioShell>
  );
}
