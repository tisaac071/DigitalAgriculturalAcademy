import Link from "next/link";
import { CoursePrice } from "@/components/course-price";
import { formatDuration } from "@/lib/format";

type CourseCardProps = {
  course: {
    title: string;
    slug: string;
    category: string;
    level: string;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    description: string;
    imageUrl: string | null;
    translations?: { language: string; title: string; description: string }[];
  };
  language?: string;
};

export function CourseCard({ course, language = "English" }: CourseCardProps) {
  const translation = course.translations?.find((item) => item.language === language);
  const title = translation?.title ?? course.title;
  const description = translation?.description ?? course.description;
  return (
    <article className="course-card">
      <Link
        className="course-image"
        href={`/courses/${course.slug}`}
        aria-label={`View ${title}`}
        style={course.imageUrl ? { backgroundImage: `url("${course.imageUrl}")` } : undefined}
      >
        <span className="course-category">{course.category}</span>
      </Link>
      <div className="course-card-body">
        <div className="course-meta">
          <span>{course.level}</span><span>{formatDuration(course.durationMinutes)}</span>
        </div>
        <h3><Link href={`/courses/${course.slug}`}>{title}</Link></h3>
        <p>{description}</p>
        <div className="course-card-footer">
          <strong><CoursePrice priceCents={course.priceCents} currency={course.currency} /></strong>
          <Link className="button button-small" href={`/courses/${course.slug}`}>View course</Link>
        </div>
      </div>
    </article>
  );
}
