import Link from "next/link";
import { notFound } from "next/navigation";
import {
  enrollInCourse,
  markLessonComplete,
  requestCourseCertificate,
  requestCoursePayment,
  submitCourseReview,
  toggleLessonBookmark,
} from "@/app/actions/learning";
import { Notice } from "@/components/notice";
import { CoursePrice } from "@/components/course-price";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPreferredLanguage } from "@/lib/language";
import { formatDuration } from "@/lib/format";

export const dynamic = "force-dynamic";

type CoursePageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    assignment?: string;
    bookmark?: string;
    certificate?: string;
    enrolled?: string;
    error?: string;
    lesson?: string;
    payment?: string;
    quiz?: string;
    review?: string;
  }>;
};

export default async function CoursePage({ params, searchParams }: CoursePageProps) {
  const [{ slug }, query, user, cookieLanguage] = await Promise.all([
    params,
    searchParams,
    getCurrentUser(),
    getPreferredLanguage(),
  ]);
  const language = user?.preferredLanguage ?? cookieLanguage;
  const course = await db.course.findFirst({
    where: { slug, published: true },
    include: {
      translations: { where: { language }, take: 1 },
      lessons: {
        orderBy: { position: "asc" },
        include: {
          translations: { where: { language }, take: 1 },
          learnerProgress: { where: { userId: user?.id ?? "" }, select: { id: true } },
          bookmarks: { where: { userId: user?.id ?? "" }, select: { id: true } },
          resources: { where: { published: true }, orderBy: { createdAt: "desc" } },
        },
      },
      resources: { where: { published: true, lessonId: null }, orderBy: { createdAt: "desc" } },
      quizzes: {
        where: { published: true },
        orderBy: { createdAt: "asc" },
        include: {
          attempts: { where: { userId: user?.id ?? "" }, orderBy: { submittedAt: "desc" }, take: 1 },
        },
      },
      assignments: {
        orderBy: { createdAt: "asc" },
        include: {
          submissions: { where: { userId: user?.id ?? "" }, orderBy: { submittedAt: "desc" }, take: 1 },
        },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { user: { select: { name: true } } },
      },
      _count: { select: { enrollments: true, reviews: true } },
    },
  });
  if (!course) notFound();

  const enrollment = user
    ? await db.enrollment.findUnique({
        where: { userId_courseId: { userId: user.id, courseId: course.id } },
        select: { id: true },
      })
    : null;
  const completeLessons = new Set(
    course.lessons
      .filter((lesson) => lesson.learnerProgress.length > 0)
      .map((lesson) => lesson.id),
  );
  const completedQuizzes = new Set(
    course.quizzes
      .filter((quiz) => quiz.attempts.some((attempt) => attempt.passed))
      .map((quiz) => quiz.id),
  );
  const canReceiveCertificate =
    Boolean(enrollment) &&
    course.lessons.length > 0 &&
    completeLessons.size === course.lessons.length &&
    completedQuizzes.size === course.quizzes.length;
  const averageRating = course.reviews.length
    ? (course.reviews.reduce((total, review) => total + review.rating, 0) / course.reviews.length).toFixed(1)
    : null;
  const title = course.translations[0]?.title ?? course.title;
  const description = course.translations[0]?.description ?? course.description;

  return (
    <div className="page-content">
      <Link className="back-link" href="/courses">← All courses</Link>
      {query.enrolled && <Notice>You are enrolled. Your learning progress is saved to your dashboard.</Notice>}
      {query.lesson && <Notice>Lesson marked complete. Keep up the good work!</Notice>}
      {query.bookmark && <Notice>Your lesson bookmark was updated.</Notice>}
      {query.review === "saved" && <Notice>Thank you for sharing your course feedback.</Notice>}
      {query.quiz && <Notice>Your latest quiz score is {query.quiz}%.</Notice>}
      {query.quiz === "invalid" && <Notice tone="error">Answer each question before submitting the quiz.</Notice>}
      {query.assignment === "submitted" && <Notice>Your practical assignment has been sent to an instructor for review.</Notice>}
      {query.assignment === "invalid" && <Notice tone="error">Your assignment response must be between 20 and 10,000 characters.</Notice>}
      {query.certificate === "incomplete" && <Notice tone="error">Complete every lesson and pass each published quiz to request this partner-issued certificate.</Notice>}
      {query.payment === "requested" && <Notice>Payment instructions have been requested. The academy team will follow up; checkout is not yet automated.</Notice>}
      {query.error === "payment-required" && <Notice tone="error">Online payment is not available yet. Request payment instructions to continue.</Notice>}

      <div className="course-detail">
        <div className="course-detail-main">
          <span className="pill">{course.category} · {course.level}</span>
          <h1>{title}</h1>
          <p className="lead">{description}</p>
          <div className="detail-meta">
            <span>{formatDuration(course.durationMinutes)}</span>
            <span>{course.lessons.length} lessons</span>
            <strong><CoursePrice priceCents={course.priceCents} currency={course.currency} /></strong>
            <span>{averageRating ? `★ ${averageRating} (${course._count.reviews} reviews)` : "No reviews yet"}</span>
          </div>
          {course.imageUrl && <div className="detail-image" style={{ backgroundImage: `url("${course.imageUrl}")` }} role="img" aria-label={`${title} course cover`} />}
          <div className="content-block">
            <h2>Course lessons</h2>
            <ol className="lesson-list">
              {course.lessons.map((lesson, index) => {
                const isComplete = completeLessons.has(lesson.id);
                const isBookmarked = lesson.bookmarks.length > 0;
                const lessonTitle = lesson.translations[0]?.title ?? lesson.title;
                const lessonContent = lesson.translations[0]?.content ?? lesson.content;
                return (
                  <li className="lesson-row lesson-row-expanded" key={lesson.id}>
                    <span className="lesson-number">{isComplete ? "✓" : String(index + 1).padStart(2, "0")}</span>
                    <div className="lesson-copy">
                      <h3>{lessonTitle}</h3>
                      {enrollment ? (
                        <>
                          <p>{lessonContent}</p>
                          {lesson.videoUrl && <video className="lesson-video" controls preload="metadata" src={lesson.videoUrl}>Your browser does not support video playback.</video>}
                          {lesson.audioUrl && <audio className="lesson-audio" controls src={lesson.audioUrl}>Your browser does not support audio playback.</audio>}
                          {lesson.transcript && <details className="transcript"><summary>Read lesson transcript</summary><p>{lesson.transcript}</p></details>}
                          {lesson.resources.length > 0 && <div className="resource-links">{lesson.resources.map((resource) => <a key={resource.id} href={resource.url} target="_blank" rel="noreferrer">↗ {resource.title} ({resource.type.toLowerCase()})</a>)}</div>}
                        </>
                      ) : <p className="muted">Enroll to access lesson content.</p>}
                    </div>
                    {enrollment && (
                      <div className="lesson-actions">
                        <form action={toggleLessonBookmark}>
                          <input type="hidden" name="lessonId" value={lesson.id} />
                          <input type="hidden" name="slug" value={course.slug} />
                          <button className="icon-button" type="submit" aria-label={isBookmarked ? "Remove bookmark" : "Bookmark lesson"}>{isBookmarked ? "★" : "☆"}</button>
                        </form>
                        {isComplete ? <span className="completed-label">Complete</span> : (
                          <form action={markLessonComplete}>
                            <input type="hidden" name="lessonId" value={lesson.id} />
                            <input type="hidden" name="slug" value={course.slug} />
                            <button className="button button-outline button-small" type="submit">Mark complete</button>
                          </form>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>

          {enrollment && (
            <>
              {course.quizzes.length > 0 && <section className="content-block"><h2>Quizzes & assessments</h2><div className="assessment-list">{course.quizzes.map((quiz) => <Link className="assessment-row" href={`/courses/${course.slug}/quiz/${quiz.id}`} key={quiz.id}><span>▤</span><div><strong>{quiz.title}</strong><small>Pass mark {quiz.passingScore}% · {completedQuizzes.has(quiz.id) ? "Passed" : "Not passed yet"}</small></div><b>Take quiz →</b></Link>)}</div></section>}
              {course.assignments.length > 0 && <section className="content-block"><h2>Practical assignments</h2><div className="assessment-list">{course.assignments.map((assignment) => <Link className="assessment-row" href={`/courses/${course.slug}/assignments/${assignment.id}`} key={assignment.id}><span>✎</span><div><strong>{assignment.title}</strong><small>{assignment.submissions[0] ? "Submitted" : "Ready to submit"}</small></div><b>Open →</b></Link>)}</div></section>}
            </>
          )}

          {course.resources.length > 0 && (
            <section className="content-block">
              <h2>Course resources</h2>
              <div className="resource-links">{course.resources.map((resource) => <a key={resource.id} href={resource.url} target="_blank" rel="noreferrer" download={resource.type === "PDF" || resource.type === "DOCUMENT"}>↓ {resource.title} ({resource.type.toLowerCase()})</a>)}</div>
            </section>
          )}

          {enrollment && <section className="content-block">
            <h2>Course feedback</h2>
            {course.reviews.map((review) => <article className="review-row" key={review.id}><strong>{review.user.name}</strong><span aria-label={`${review.rating} out of 5 stars`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>{review.comment && <p>{review.comment}</p>}</article>)}
            <form action={submitCourseReview} className="review-form">
              <input type="hidden" name="courseId" value={course.id} />
              <input type="hidden" name="slug" value={course.slug} />
              <label className="field"><span>Your rating</span><select className="input" name="rating" defaultValue="5"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></label>
              <label className="field"><span>Instructor feedback / review</span><textarea className="input" name="comment" rows={3} maxLength={2000} /></label>
              <button className="button button-outline button-small" type="submit">Save feedback</button>
            </form>
          </section>}
        </div>
        <aside className="enroll-card">
          <span className="eyebrow eyebrow-green">Start learning</span>
          <h2><CoursePrice priceCents={course.priceCents} currency={course.currency} /></h2>
          <p>{formatDuration(course.durationMinutes)} · {course.lessons.length} practical lessons</p>
          {enrollment ? (
            <>
              <Link className="button button-full" href="/dashboard">Continue in my dashboard</Link>
              {canReceiveCertificate && <><p className="certificate-hint">TCY Coffee Yard issues course certificates. Requesting one shares your name, email and completed course with the partner.</p><form action={requestCourseCertificate}><input type="hidden" name="slug" value={course.slug} /><button className="button button-outline button-full certificate-button" type="submit">Request TCY certificate</button></form></>}
              {!canReceiveCertificate && <span className="muted certificate-hint">Complete all lessons and pass course quizzes to unlock your certificate.</span>}
            </>
          ) : course.priceCents === 0 ? (
            user ? (
              <form action={enrollInCourse}>
                <input type="hidden" name="slug" value={course.slug} />
                <button className="button button-full" type="submit">Enroll for free</button>
              </form>
            ) : <Link className="button button-full" href="/login">Sign in to enroll</Link>
          ) : (
            user ? (
              <form action={requestCoursePayment}>
                <input type="hidden" name="slug" value={course.slug} />
                <button className="button button-full" type="submit">Request payment instructions</button>
              </form>
            ) : <Link className="button button-full" href="/login">Sign in to request access</Link>
          )}
          <ul className="check-list"><li>Learn at your own pace</li><li>Track your progress</li><li>Access on mobile or desktop</li><li>Save course notes and resources</li></ul>
        </aside>
      </div>
    </div>
  );
}
