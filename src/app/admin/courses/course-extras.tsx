import Link from "next/link";
import { createCourseAssignment, createCourseQuiz } from "@/app/actions/content";

type CourseExtrasProps = {
  course: {
    id: string;
    slug: string;
    quizzes: { id: string; title: string; published: boolean; _count: { questions: number } }[];
    assignments: { id: string; title: string; _count: { submissions: number } }[];
  };
};

export function CourseExtras({ course }: CourseExtrasProps) {
  return (
    <div className="course-extras">
      <section className="panel">
        <h2>Assessments & quizzes</h2>
        {course.quizzes.length ? <ul className="cms-content-list">{course.quizzes.map((quiz) => <li key={quiz.id}><span>{quiz.title}<small>{quiz._count.questions} questions · {quiz.published ? "Published" : "Draft"}</small></span><Link className="text-link" href={`/courses/${course.slug}/quiz/${quiz.id}`}>Preview ↗</Link></li>)}</ul> : <p className="muted">No quizzes have been created.</p>}
        <form action={createCourseQuiz} className="stack-form">
          <input type="hidden" name="courseId" value={course.id} />
          <label className="field"><span>Quiz title</span><input className="input" name="title" required minLength={3} maxLength={180} /></label>
          <label className="field"><span>Pass mark (%)</span><input className="input" type="number" name="passingScore" min={1} max={100} defaultValue={70} required /></label>
          <label className="field"><span>Questions <small>(one per line)</small></span><textarea className="input lesson-editor" name="questions" rows={6} required placeholder={"What improves soil structure? | Compost;Overgrazing;Bare soil | 1 | Organic matter improves soil structure.\nWhen should coffee cherries be harvested? | Unripe;Ripe;Dry | 2"} /></label>
          <small className="muted">Format: question | answer 1;answer 2;answer 3 | correct answer number (1-based) | optional explanation.</small>
          <label className="checkbox-field"><input type="checkbox" name="published" /><span><strong>Publish quiz</strong></span></label>
          <button className="button button-outline" type="submit">Add quiz</button>
        </form>
      </section>
      <section className="panel">
        <h2>Practical assignments</h2>
        {course.assignments.length ? <ul className="cms-content-list">{course.assignments.map((assignment) => <li key={assignment.id}><span>{assignment.title}<small>{assignment._count.submissions} submissions</small></span><Link className="text-link" href={`/courses/${course.slug}/assignments/${assignment.id}`}>Preview ↗</Link></li>)}</ul> : <p className="muted">No practical assignments have been added.</p>}
        <form action={createCourseAssignment} className="stack-form">
          <input type="hidden" name="courseId" value={course.id} />
          <label className="field"><span>Assignment title</span><input className="input" name="title" required minLength={3} maxLength={180} /></label>
          <label className="field"><span>Instructions</span><textarea className="input" name="prompt" rows={5} required minLength={20} maxLength={5000} placeholder="Ask learners to complete a practical field activity and describe what to submit." /></label>
          <button className="button button-outline" type="submit">Add assignment</button>
        </form>
      </section>
    </div>
  );
}
