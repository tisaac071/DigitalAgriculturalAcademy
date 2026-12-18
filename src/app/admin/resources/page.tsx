import type { Metadata } from "next";
import { ResourceType } from "@prisma/client";
import { createLearningResource, deleteLearningResource } from "@/app/actions/content";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Resource library" };
type ResourceAdminProps = { searchParams: Promise<{ created?: string; deleted?: string; error?: string }> };

export default async function AdminResourcesPage({ searchParams }: ResourceAdminProps) {
  const [query, resources, courses, lessons] = await Promise.all([
    searchParams,
    db.learningResource.findMany({ orderBy: { createdAt: "desc" }, include: { course: { select: { title: true } } } }),
    db.course.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.lesson.findMany({
      orderBy: [{ course: { title: "asc" } }, { position: "asc" }],
      select: { id: true, title: true, course: { select: { title: true } } },
    }),
  ]);
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Content management</span><h1>Resource library</h1><p>Publish farm guides, audio, video, documents and course materials.</p></div></div>
      {query.created && <Notice>Resource created.</Notice>}
      {query.deleted && <Notice>Resource removed.</Notice>}
      {query.error && <Notice tone="error">Review the resource fields and try again.</Notice>}
      <form action={createLearningResource} className="panel editor-form resource-editor">
        <h2>Add a resource</h2>
        <div className="form-grid">
          <label className="field"><span>Title</span><input className="input" name="title" required minLength={3} maxLength={180} /></label>
          <label className="field"><span>Resource type</span><select className="input" name="type">{Object.values(ResourceType).map((type) => <option key={type}>{type}</option>)}</select></label>
          <label className="field"><span>Category</span><input className="input" name="category" maxLength={80} placeholder="Coffee, soils, livestock..." /></label>
          <label className="field"><span>Related course <small>(optional)</small></span><select className="input" name="courseId" defaultValue=""><option value="">Public library resource</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
          <label className="field"><span>Related lesson <small>(optional)</small></span><select className="input" name="lessonId" defaultValue=""><option value="">None</option>{lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.course.title} · {lesson.title}</option>)}</select></label>
          <label className="field field-full"><span>Resource URL</span><input className="input" type="url" name="url" required maxLength={1000} placeholder="https://" /></label>
          <label className="field field-full"><span>Description</span><textarea className="input" name="description" rows={3} maxLength={2000} /></label>
          <label className="checkbox-field field-full"><input type="checkbox" name="published" /><span><strong>Publish resource</strong><small>Published library items are visible to learners.</small></span></label>
          <div className="field-full"><button className="button" type="submit">Save resource</button></div>
        </div>
        <p className="muted">Add a hosted file URL. Configure managed object storage before uploading sensitive or large files.</p>
      </form>
      <section className="section">
        <div className="section-heading"><div><h2>Current resources</h2></div></div>
        {resources.length ? <div className="table-wrap panel"><table className="data-table"><thead><tr><th>Title</th><th>Type</th><th>Course</th><th>Published</th><th></th></tr></thead><tbody>{resources.map((resource) => <tr key={resource.id}><td>{resource.title}</td><td>{resource.type}</td><td>{resource.course?.title ?? resource.category ?? "Library"}</td><td><span className="status-tag">{resource.published ? "Published" : "Draft"}</span></td><td><form action={deleteLearningResource}><input type="hidden" name="resourceId" value={resource.id} /><button className="text-button" type="submit">Delete</button></form></td></tr>)}</tbody></table></div> : <div className="empty-panel">No resources have been added.</div>}
      </section>
    </div>
  );
}
