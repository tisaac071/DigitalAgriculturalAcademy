import Link from "next/link";
import { db } from "@/lib/db";
import { CoursePrice } from "@/components/course-price";
import { Notice } from "@/components/notice";

export const dynamic = "force-dynamic";

type AdminCoursesProps = { searchParams: Promise<{ deleted?: string; error?: string }> };

export default async function AdminCoursesPage({ searchParams }: AdminCoursesProps) {
  const query = await searchParams;
  const courses = await db.course.findMany({
    orderBy: [{ updatedAt: "desc" }],
    include: { _count: { select: { lessons: true, enrollments: true } } },
  });
  return (
    <div>
      <div className="page-heading page-heading-row"><div><span className="eyebrow eyebrow-green">Content management</span><h1>Courses & lessons</h1><p>Draft, edit and publish agricultural learning content.</p></div><Link className="button" href="/admin/courses/new">＋ New course</Link></div>
      {query.deleted && <Notice>Course deleted.</Notice>}
      {query.error && <Notice tone="error">The requested course action could not be completed.</Notice>}
      <div className="table-wrap panel">
        <table className="data-table"><thead><tr><th>Course</th><th>Lessons</th><th>Enrolments</th><th>Price</th><th>Visibility</th><th>Manage</th></tr></thead>
          <tbody>{courses.map((course) => <tr key={course.id}>
            <td><strong>{course.title}</strong><small className="table-subtitle">{course.category} · {course.level}</small></td>
            <td>{course._count.lessons}</td><td>{course._count.enrollments}</td><td><CoursePrice priceCents={course.priceCents} currency={course.currency} /></td>
            <td><span className={`status-tag ${course.published ? "" : "status-draft"}`}>{course.published ? "Published" : "Draft"}</span></td>
            <td><Link className="text-link" href={`/admin/courses/${course.id}`}>Edit</Link></td>
          </tr>)}</tbody>
        </table>
        {!courses.length && <div className="empty-panel">No courses yet. Create your first course.</div>}
      </div>
    </div>
  );
}
