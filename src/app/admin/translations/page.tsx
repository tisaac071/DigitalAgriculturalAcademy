import type { Metadata } from "next";
import { saveCourseTranslation, saveLessonTranslation } from "@/app/actions/content";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Translations" };
const languages = ["Luganda", "Runyakitara", "Lumasaba", "Lugbara", "Swahili"];

type TranslationPageProps = {
  searchParams: Promise<{ courseId?: string; error?: string; language?: string; lessonId?: string; saved?: string }>;
};

export default async function TranslationAdminPage({ searchParams }: TranslationPageProps) {
  const query = await searchParams;
  const courses = await db.course.findMany({
    orderBy: { title: "asc" },
    include: { lessons: { orderBy: { position: "asc" }, select: { id: true, title: true } } },
  });
  const selectedCourse = courses.find((course) => course.id === query.courseId) ?? courses[0];
  const courseTranslations = selectedCourse
    ? await db.courseTranslation.findMany({ where: { courseId: selectedCourse.id } })
    : [];
  const selectedLesson = selectedCourse?.lessons.find((lesson) => lesson.id === query.lessonId) ?? selectedCourse?.lessons[0];
  const selectedLanguage = languages.includes(query.language ?? "") ? query.language! : languages[0];
  const lessonTranslation = selectedLesson
    ? await db.lessonTranslation.findUnique({
        where: { lessonId_language: { lessonId: selectedLesson.id, language: selectedLanguage } },
      })
    : null;

  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Content localization</span><h1>Translations</h1><p>Manage localized course descriptions, lessons and transcripts.</p></div></div>
      {query.saved && <Notice>Translation saved.</Notice>}
      {query.error && <Notice tone="error">Review the translation fields and try again.</Notice>}
      <form className="panel translation-picker" action="/admin/translations">
        <label className="field"><span>Choose course</span><select className="input" name="courseId" defaultValue={selectedCourse?.id}>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
        <button className="button button-outline" type="submit">Select</button>
      </form>
      {selectedCourse ? (
        <>
          <section className="section">
            <div className="section-heading"><div><h2>{selectedCourse.title}</h2><p>Localized catalogue title and description.</p></div></div>
            <div className="translation-grid">
              {languages.map((language) => {
                const translation = courseTranslations.find((item) => item.language === language);
                return (
                  <form action={saveCourseTranslation} className="panel translation-card" key={language}>
                    <input type="hidden" name="courseId" value={selectedCourse.id} />
                    <input type="hidden" name="language" value={language} />
                    <h3>{language}</h3>
                    <label className="field"><span>Course title</span><input className="input" name="title" defaultValue={translation?.title} required minLength={3} maxLength={160} /></label>
                    <label className="field"><span>Description</span><textarea className="input" name="description" rows={4} defaultValue={translation?.description} required minLength={20} maxLength={5000} /></label>
                    <button className="button button-outline button-small" type="submit">Save {language}</button>
                  </form>
                );
              })}
            </div>
          </section>
          <section className="section">
            <div className="section-heading"><div><h2>Lesson translation</h2><p>Translate one lesson at a time, including the transcript.</p></div></div>
            {selectedLesson ? (
              <>
                <form action="/admin/translations" className="translation-picker">
                  <input type="hidden" name="courseId" value={selectedCourse.id} />
                  <label className="field"><span>Lesson</span><select className="input" name="lessonId" defaultValue={selectedLesson.id}>{selectedCourse.lessons.map((lesson) => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}</select></label>
                  <label className="field"><span>Language</span><select className="input" name="language" defaultValue={selectedLanguage}>{languages.map((language) => <option key={language}>{language}</option>)}</select></label>
                  <button className="button button-outline" type="submit">Load lesson</button>
                </form>
                <form action={saveLessonTranslation} className="panel translation-card">
                  <input type="hidden" name="lessonId" value={selectedLesson.id} />
                  <input type="hidden" name="language" value={selectedLanguage} />
                  <h3>{selectedLesson.title} · {selectedLanguage}</h3>
                  <label className="field"><span>Translated lesson title</span><input className="input" name="title" defaultValue={lessonTranslation?.title} required minLength={2} maxLength={160} /></label>
                  <label className="field"><span>Translated lesson content</span><textarea className="input" name="content" rows={5} defaultValue={lessonTranslation?.content} required minLength={10} maxLength={5000} /></label>
                  <label className="field"><span>Translated transcript <small>(optional)</small></span><textarea className="input" name="transcript" rows={5} defaultValue={lessonTranslation?.transcript ?? ""} maxLength={15000} /></label>
                  <button className="button" type="submit">Save lesson translation</button>
                </form>
              </>
            ) : <div className="empty-panel">Add a lesson before creating a lesson translation.</div>}
          </section>
        </>
      ) : <div className="empty-panel">Create a course before managing translations.</div>}
    </div>
  );
}
