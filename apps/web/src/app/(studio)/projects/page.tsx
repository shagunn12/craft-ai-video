import Link from "next/link";
import { pageOwner } from "../../../server/access";
import { listProjects } from "../../../server/projects";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const owner = await pageOwner();
  const { cursor } = await searchParams;
  const result = owner
    ? await listProjects(owner.id, 20, cursor)
    : { items: [], nextCursor: null };
  return (
    <section className="destination">
      <div className="section-heading">
        <h1>Projects</h1>
        <Link href="/">+ New project</Link>
      </div>
      {result.items.length ? (
        <div className="idea-grid">
          {result.items.map((p) => (
            <Link
              className="glass card-copy"
              href={`/projects/${p.id}`}
              key={p.id}
            >
              <h2>{String(p.title)}</h2>
              <p>
                Draft ·{" "}
                {new Date(p.createdAt).toLocaleDateString("en-GB", {
                  timeZone: "Asia/Kolkata",
                })}
              </p>
              <span>Continue →</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty glass">
          <h2>No projects yet</h2>
          <p>
            {owner
              ? "Choose a topic in Studio to save your first project."
              : "Sign in in connected mode to save projects."}
          </p>
          <Link href="/">Start a project →</Link>
        </div>
      )}
      {result.nextCursor && (
        <Link
          href={`/projects?cursor=${encodeURIComponent(result.nextCursor)}`}
        >
          Next page →
        </Link>
      )}
    </section>
  );
}
