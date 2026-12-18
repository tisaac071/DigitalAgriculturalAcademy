import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { submitQuiz } from "@/app/actions/learning";
import { Notice } from "@/components/notice";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Course quiz" };
type QuizPageProps = {
  params: Promise<{ slug: string; quizId: string }>;
  searchParams: Promise<{ result?: string }>;
};

export default async function QuizPage({ params, searchParams }: QuizPageProps) {
  const [route, query, user] = await Promise.all([params, searchParams, requireUser()]);
  const quiz = await db.quiz.findFirst({
    where: {
      id: route.quizId,
      published: true,
      course: {
        slug: route.slug,
        published: true,
        enrollments: { some: { userId: user.id } },
      },
    },
    include: {
      course: { select: { title: true } },
      questions: { orderBy: { position: "asc" } },
      attempts: { where: { userId: user.id }, orderBy: { submittedAt: "desc" }, take: 1 },
    },
  });
  if (!quiz) redirect(`/courses/${route.slug}`);
  const lastAttempt = quiz.attempts[0];
  const previousAnswers =
    lastAttempt?.answers && typeof lastAttempt.answers === "object" && !Array.isArray(lastAttempt.answers)
      ? lastAttempt.answers as Record<string, number>
      : {};

  return (
    <div className="page-content narrow-content">
      <Link className="back-link" href={`/courses/${route.slug}`}>← {quiz.course.title}</Link>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Knowledge check</span><h1>{quiz.title}</h1><p>Pass mark: {quiz.passingScore}%. Choose one answer for every question.</p></div></div>
      {lastAttempt && <Notice tone={lastAttempt.passed ? "success" : "error"}>Latest result: {lastAttempt.score}% · {lastAttempt.passed ? "Passed" : "Not passed yet"}. You may retake this quiz.</Notice>}
      {quiz.questions.length ? (
        <form action={submitQuiz} className="panel quiz-form">
          <input type="hidden" name="quizId" value={quiz.id} />
          <input type="hidden" name="slug" value={route.slug} />
          {quiz.questions.map((question, index) => (
            <fieldset className="quiz-question" key={question.id}>
              <legend>{index + 1}. {question.prompt}</legend>
              <div className="quiz-options">
                {question.options.map((option, optionIndex) => (
                  <label className="quiz-option" key={optionIndex}>
                    <input type="radio" name={`question-${question.id}`} value={optionIndex} required />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
              {lastAttempt && previousAnswers[question.id] !== undefined && (
                <p className="muted quiz-feedback">
                  Correct answer: {question.options[question.correctIndex]}.
                  {question.explanation ? ` ${question.explanation}` : ""}
                </p>
              )}
            </fieldset>
          ))}
          <button className="button" type="submit">Submit answers</button>
        </form>
      ) : <div className="empty-panel">This quiz has no questions yet.</div>}
      {query.result && <Notice>Your quiz was submitted.</Notice>}
    </div>
  );
}
