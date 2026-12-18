import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCourse, updateCourse } from "@/app/actions/admin";
import { CourseEditor } from "@/app/admin/courses/course-editor";
import { CourseExtras } from "@/app/admin/courses/course-extras";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit course" };
type EditCourseProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ assignment?: string; error?: string; quiz?: string; saved?: string }>;
};

export default async function EditCoursePage({ params, searchParams }: EditCourseProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const course = await db.course.findUnique({
    where: { id },
    include: {
      lessons: {
        orderBy: { position: "asc" },
        select: { title: true, content: true, videoUrl: true, audioUrl: true, transcript: true },
      },
      quizzes: { include: { _count: { select: { questions: true } } }, orderBy: { createdAt: "desc" } },
      assignments: { include: { _count: { select: { submissions: true } } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!course) notFound();

  return (
    <div>
      <Link className="back-link" href="/admin/courses">← Courses</Link>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Content management</span><h1>Edit course</h1><p>Changes to published content appear in the public catalogue.</p></div></div>
      {query.saved && <Notice>Course changes saved.</Notice>}
      <CourseEditor action={updateCourse} course={course} error={Boolean(query.error)} />
      {query.quiz && <Notice>Quiz added to this course.</Notice>}
      {query.assignment && <Notice>Assignment added to this course.</Notice>}
      <CourseExtras course={course} />
      <div className="editor-links"><Link className="button button-outline button-small" href="/admin/resources">Manage learning resources</Link><Link className="button button-outline button-small" href="/admin/translations">Manage translations</Link></div>
      <section className="danger-zone">
        <div><h2>Delete course</h2><p>Deleting a course also removes its lessons, enrolments and lesson progress.</p></div>
        <form action={deleteCourse}>
          <input type="hidden" name="id" value={course.id} />
          <button className="button button-danger" type="submit">Delete course</button>
        </form>
      </section>
    </div>
  );
}
