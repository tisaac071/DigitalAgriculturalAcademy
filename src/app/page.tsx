import Link from "next/link";
import { CourseCard } from "@/components/course-card";
import { db } from "@/lib/db";
import { getPreferredLanguage } from "@/lib/language";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const language = await getPreferredLanguage();
  const courses = await db.course.findMany({
    where: { published: true },
    orderBy: { createdAt: "asc" },
    take: 6,
    include: { translations: { where: { language }, select: { language: true, title: true, description: true } } },
  });

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow">Agricultural learning without boundaries</span>
          <h1>Grow better.<br />Harvest more.</h1>
          <p>
            Your online and field-learning partner for practical, sustainable
            agriculture. Learn from experienced instructors in the language you understand.
          </p>
          <div className="hero-actions">
            <Link className="button" href="/courses">Explore courses <span aria-hidden="true">→</span></Link>
            <Link className="button button-light" href="/training">Book a training</Link>
          </div>
        </div>
      </section>

      <section className="trust-grid" aria-label="Academy benefits">
        <div><span aria-hidden="true">🌍</span><strong>Learn in your language</strong></div>
        <div><span aria-hidden="true">👩🏽‍🌾</span><strong>Expert instructors</strong></div>
        <div><span aria-hidden="true">🌿</span><strong>Online & field training</strong></div>
        <div><span aria-hidden="true">🏅</span><strong>Track your progress</strong></div>
      </section>

      <section className="section">
        <div className="section-heading">
          <div><span className="eyebrow eyebrow-green">Learn something practical</span><h2>Start learning today</h2><p>Knowledge for every stage of your agricultural journey.</p></div>
        </div>
        {courses.length ? (
          <>
            <div className="course-grid">{courses.map((course) => <CourseCard key={course.id} course={course} language={language} />)}</div>
            <div className="home-courses-more"><Link className="button button-outline" href="/courses">View all courses <span aria-hidden="true">→</span></Link></div>
          </>
        ) : (
          <div className="empty-panel">New courses are being prepared. Please check back soon.</div>
        )}
      </section>

      <section className="section">
        <div className="section-heading">
          <div><span className="eyebrow eyebrow-green">Learn your way</span><h2>Training that fits your needs</h2><p>Learn independently, with an expert, or as an organisation.</p></div>
        </div>
        <div className="feature-grid">
          <article className="feature-card"><span className="feature-icon">🎓</span><h3>Self-paced learning</h3><p>Access structured lessons and resources whenever it suits you.</p><Link className="text-link" href="/courses">Browse courses →</Link></article>
          <article className="feature-card"><span className="feature-icon">🛍️</span><h3>Farm shop</h3><p>Request coffee, coffee beans, seedlings and practical farming supplies.</p><Link className="text-link" href="/shop">Explore the shop →</Link></article>
          <article className="feature-card"><span className="feature-icon">🧑🏽‍🌾</span><h3>One-on-one expert sessions</h3><p>Book a subject expert for personalised guidance on your farm or agribusiness.</p><Link className="text-link" href="/training">Find an expert →</Link></article>
          <article className="feature-card"><span className="feature-icon">🤝</span><h3>Group & institutional training</h3><p>Request tailored programmes for cooperatives, farmer groups and organisations.</p><Link className="text-link" href="/training">Request training →</Link></article>
        </div>
      </section>
    </>
  );
}
