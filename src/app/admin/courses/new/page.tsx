import type { Metadata } from "next";
import Link from "next/link";
import { createCourse } from "@/app/actions/admin";
import { CourseEditor } from "@/app/admin/courses/course-editor";

export const metadata: Metadata = { title: "Create a course" };
type NewCourseProps = { searchParams: Promise<{ error?: string }> };

export default async function NewCoursePage({ searchParams }: NewCourseProps) {
  const { error } = await searchParams;
  return (
    <div>
      <Link className="back-link" href="/admin/courses">← Courses</Link>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Content management</span><h1>Create a course</h1><p>Add structured course details and lessons.</p></div></div>
      <CourseEditor action={createCourse} error={Boolean(error)} />
    </div>
  );
}
