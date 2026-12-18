import type { Metadata } from "next";
import { ResourceType } from "@prisma/client";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Learning resources" };

const resourceIcons: Record<ResourceType, string> = {
  PDF: "▤",
  AUDIO: "♫",
  VIDEO: "▶",
  DOCUMENT: "▧",
  LINK: "↗",
  ARTICLE: "✎",
};

export default async function ResourcesPage() {
  const resources = await db.learningResource.findMany({
    where: { published: true, courseId: null, lessonId: null },
    orderBy: [{ category: "asc" }, { createdAt: "desc" }],
  });
  return (
    <div className="page-content">
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Knowledge library</span><h1>Farm learning resources</h1><p>Downloadable guides and trusted learning materials for your farm.</p></div></div>
      {resources.length ? (
        <div className="resource-grid">{resources.map((resource) => <article className="panel resource-card" key={resource.id}><span className="feature-icon">{resourceIcons[resource.type]}</span>{resource.category && <span className="pill">{resource.category}</span>}<h2>{resource.title}</h2><p className="muted">{resource.description}</p><a className="button button-outline button-small" href={resource.url} target="_blank" rel="noreferrer" download={resource.type === "PDF" || resource.type === "DOCUMENT"}>Open resource ↗</a></article>)}</div>
      ) : <div className="empty-panel">New farm guides and learning materials will appear here as they are published.</div>}
    </div>
  );
}
