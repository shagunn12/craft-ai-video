import Link from "next/link";
import { notFound } from "next/navigation";
import { pageOwner } from "../../../../server/access";
import { projectDetail } from "../../../../server/projects";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const owner = await pageOwner();
  if (!owner) notFound();
  const { id } = await params;
  const project = await projectDetail(owner.id, id);
  if (!project) notFound();
  return (
    <section className="destination narrow">
      <Link href="/projects">← Projects</Link>
      <h1>{project.title}</h1>
      <div className="glass card-copy">
        <p>Saved draft · Version {String(project.draft.version)}</p>
        <h2>Your topic</h2>
        <p>{project.topic}</p>
        <p>
          Voice: {project.draft.voicePresetId === "male" ? "George" : "Alice"}
        </p>
        <p>
          Your project is saved. Storyboard generation and editing are the next
          milestone.
        </p>
      </div>
    </section>
  );
}
