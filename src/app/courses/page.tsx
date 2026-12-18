import Link from "next/link";
import { CourseCard } from "@/components/course-card";
import { db } from "@/lib/db";
import { getPreferredLanguage } from "@/lib/language";

export const dynamic = "force-dynamic";

type CoursesPageProps = {
  searchParams: Promise<{ q?: string; category?: string; level?: string; price?: string; duration?: string }>;
};

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
  const [{ q = "", category = "", level = "", price = "", duration = "" }, language, [categories, levels]] = await Promise.all([
    searchParams,
    getPreferredLanguage(),
    Promise.all([
      db.course.findMany({ where: { published: true }, distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } }),
      db.course.findMany({ where: { published: true }, distinct: ["level"], select: { level: true }, orderBy: { level: "asc" } }),
    ]),
  ]);
  const normalizedQuery = q.trim();
  const durationFilter = duration === "short"
    ? { lt: 60 }
    : duration === "medium"
      ? { gte: 60, lte: 180 }
      : duration === "long"
        ? { gt: 180 }
        : undefined;
  const courses = await db.course.findMany({
    where: {
      published: true,
      ...(category ? { category } : {}),
      ...(level ? { level } : {}),
      ...(price === "free" ? { priceCents: 0 } : price === "paid" ? { priceCents: { gt: 0 } } : {}),
      ...(durationFilter ? { durationMinutes: durationFilter } : {}),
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
  const hasFilters = Boolean(q || category || level || price || duration);

  return (
    <div className="page-content">
      <div className="page-heading">
        <div><span className="eyebrow eyebrow-green">Explore the academy</span><h1>Course catalogue</h1><p>Build skills. Transform agriculture.</p></div>
      </div>
      <form className="catalog-controls catalog-filter-panel" action="/courses">
        <div className="catalog-search-row"><label className="sr-only" htmlFor="course-search">Search courses</label>
          <input id="course-search" className="input search-input" name="q" defaultValue={q} placeholder="Search courses, skills or topics" />
          <button className="button" type="submit">Find courses</button>
        </div>
        <div className="catalog-filter-row">
          <label className="catalog-filter-field"><span>Category</span><select className="input" name="category" defaultValue={category}>
            <option value="">All categories</option>
            {categories.map(({ category: item }) => <option key={item} value={item}>{item}</option>)}
          </select></label>
          <label className="catalog-filter-field"><span>Level</span><select className="input" name="level" defaultValue={level}>
            <option value="">All levels</option>
            {levels.map(({ level: item }) => <option key={item} value={item}>{item}</option>)}
          </select></label>
          <label className="catalog-filter-field"><span>Price</span><select className="input" name="price" defaultValue={price}>
            <option value="">Any price</option><option value="free">Free</option><option value="paid">Paid</option>
          </select></label>
          <label className="catalog-filter-field"><span>Course length</span><select className="input" name="duration" defaultValue={duration}>
            <option value="">Any length</option><option value="short">Under 1 hour</option><option value="medium">1–3 hours</option><option value="long">Over 3 hours</option>
          </select></label>
          {hasFilters && <Link className="catalog-clear-link" href="/courses">Clear filters</Link>}
        </div>
      </form>
      <p className="catalog-result-count">{courses.length} {courses.length === 1 ? "course" : "courses"} found</p>
      {courses.length ? (
        <div className="course-grid">{courses.map((course) => <CourseCard key={course.id} course={course} language={language} />)}</div>
      ) : (
        <div className="empty-panel">No courses match that search. Try another topic or clear the filters.</div>
      )}
    </div>
  );
}
