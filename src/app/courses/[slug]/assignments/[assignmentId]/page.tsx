import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { submitAssignment } from "@/app/actions/learning";
import { Notice } from "@/components/notice";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Practical assignment" };
type AssignmentPageProps = {
  params: Promise<{ slug: string; assignmentId: string }>;
  searchParams: Promise<{ submitted?: string }>;
};

export default async function AssignmentPage({ params, searchParams }: AssignmentPageProps) {
  const [route, query, user] = await Promise.all([params, searchParams, requireUser()]);
  const assignment = await db.practicalAssignment.findFirst({
    where: {
      id: route.assignmentId,
      course: { slug: route.slug, published: true, enrollments: { some: { userId: user.id } } },
    },
    include: {
      course: { select: { title: true } },
      submissions: { where: { userId: user.id }, orderBy: { submittedAt: "desc" }, take: 1 },
    },
  });
  if (!assignment) redirect(`/courses/${route.slug}`);
  const submission = assignment.submissions[0];
  return (
    <div className="page-content narrow-content">
      <Link className="back-link" href={`/courses/${route.slug}`}>← {assignment.course.title}</Link>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Field practice</span><h1>{assignment.title}</h1><p>Complete this practical activity and share your observations with your instructor.</p></div></div>
      {query.submitted && <Notice>Your assignment has been submitted for instructor review.</Notice>}
      <section className="panel"><h2>Assignment</h2><p className="assignment-prompt">{assignment.prompt}</p>
        {submission && <div className="submission-feedback"><span className="status-tag">{submission.reviewedAt ? "Reviewed" : "Submitted"}</span><p><strong>Your response</strong></p><p>{submission.answer}</p>{submission.feedback && <><p><strong>Instructor feedback</strong></p><p>{submission.feedback}</p></>}{submission.score !== null && <p><strong>Score:</strong> {submission.score}%</p>}</div>}
        <form action={submitAssignment} className="stack-form">
          <input type="hidden" name="assignmentId" value={assignment.id} />
          <input type="hidden" name="slug" value={route.slug} />
          <label className="field"><span>{submission ? "Submit an updated response" : "Your field observations and response"}</span><textarea className="input" name="answer" rows={7} minLength={20} maxLength={10000} required defaultValue={submission?.answer} placeholder="Describe what you observed, the actions you took and what you learned." /></label>
          <button className="button" type="submit">Submit assignment</button>
        </form>
      </section>
    </div>
  );
}
