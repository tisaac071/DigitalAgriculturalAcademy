import Link from "next/link";
import { CourseCard } from "@/components/course-card";
import { db } from "@/lib/db";
import { getPreferredLanguage } from "@/lib/language";

export const dynamic = "force-dynamic";

type CoursesPageProps = {
  searchParams: Promise<{ q?: string; category?: string }>;
};

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
  const [{ q = "", category = "" }, language] = await Promise.all([searchParams, getPreferredLanguage()]);
  const normalizedQuery = q.trim();
  const courses = await db.course.findMany({
    where: {
      published: true,
      ...(category ? { category } : {}),
      ...(normalizedQuery
        ? {
            OR: [
              { title: { contains: normalizedQuery, mode: "insensitive" } },
              { description: { contains: normalizedQuery, mode: "insensitive" } },
              { category: { contains: normalizedQuery, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ category: "asc" }, { title: "asc" }],
    include: { translations: { where: { language }, select: { language: true, title: true, description: true } } },
  });
  const categories = await db.course.findMany({
    where: { published: true },
    distinct: ["category"],
    select: { category: true },
    orderBy: { category: "asc" },
  });

  return (
    <div className="page-content">
      <div className="page-heading">
        <div><span className="eyebrow eyebrow-green">Explore the academy</span><h1>Course catalogue</h1><p>Build skills. Transform agriculture.</p></div>
      </div>
      <form className="catalog-controls" action="/courses">
        <label className="sr-only" htmlFor="course-search">Search courses</label>
        <input id="course-search" className="input search-input" name="q" defaultValue={q} placeholder="Search courses, skills or topics" />
        <label className="sr-only" htmlFor="course-category">Filter by category</label>
        <select id="course-category" className="input" name="category" defaultValue={category}>
          <option value="">All categories</option>
          {categories.map(({ category: item }) => <option key={item} value={item}>{item}</option>)}
        </select>
        <button className="button" type="submit">Search</button>
        {(q || category) && <Link className="button button-outline" href="/courses">Clear</Link>}
      </form>
      {courses.length ? (
        <div className="course-grid">{courses.map((course) => <CourseCard key={course.id} course={course} language={language} />)}</div>
      ) : (
        <div className="empty-panel">No courses match that search. Try another topic or clear the filters.</div>
      )}
    </div>
  );
}
