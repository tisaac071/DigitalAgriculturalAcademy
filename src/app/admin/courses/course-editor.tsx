import type { createCourse, updateCourse } from "@/app/actions/admin";

type CourseEditorProps = {
  action: typeof createCourse | typeof updateCourse;
  course?: {
    id: string;
    title: string;
    slug: string;
    category: string;
    level: string;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    description: string;
    imageUrl: string | null;
    published: boolean;
    lessons: {
      title: string;
      content: string;
      videoUrl: string | null;
      audioUrl: string | null;
      transcript: string | null;
    }[];
  };
  error?: boolean;
};

export function CourseEditor({ action, course, error }: CourseEditorProps) {
  const lessons = course?.lessons.map((lesson) => `${lesson.title} | ${lesson.content} | ${lesson.videoUrl ?? ""} | ${lesson.audioUrl ?? ""} | ${lesson.transcript ?? ""}`).join("\n") ?? "";
  return (
    <div className="editor-container">
      {error && <p className="notice notice-error" role="alert">Review the course fields and lesson format, then save again.</p>}
      <form action={action} className="panel editor-form">
        {course && <input type="hidden" name="id" value={course.id} />}
        <div className="form-grid">
          <label className="field"><span>Course title</span><input className="input" name="title" defaultValue={course?.title} required minLength={4} maxLength={160} /></label>
          <label className="field"><span>URL slug <small>(lowercase and hyphens)</small></span><input className="input" name="slug" defaultValue={course?.slug} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={180} placeholder="coffee-farming-basics" /></label>
          <label className="field"><span>Category</span><input className="input" name="category" defaultValue={course?.category} required maxLength={80} placeholder="Coffee" /></label>
          <label className="field"><span>Level</span><select className="input" name="level" defaultValue={course?.level ?? "Beginner"} required><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
          <label className="field"><span>Duration (minutes)</span><input className="input" name="durationMinutes" type="number" defaultValue={course?.durationMinutes ?? 60} min={1} max={100000} required /></label>
          <label className="field"><span>Price (minor currency units)</span><input className="input" name="priceCents" type="number" defaultValue={course?.priceCents ?? 0} min={0} max={100000000} required /><small>For UGX, enter 100 minor units per shilling (UGX 45,000 = 4,500,000).</small></label>
          <label className="field"><span>Currency code</span><input className="input" name="currency" defaultValue={course?.currency ?? "UGX"} required minLength={3} maxLength={3} /></label>
          <label className="field"><span>Cover image URL <small>(optional)</small></span><input className="input" name="imageUrl" type="url" defaultValue={course?.imageUrl ?? ""} maxLength={1000} /></label>
          <label className="field field-full"><span>Course description</span><textarea className="input" name="description" rows={4} required minLength={20} maxLength={5000} defaultValue={course?.description} /></label>
          <label className="field field-full"><span>Lessons <small>(one per line)</small></span><textarea className="input lesson-editor" name="lessons" rows={8} required maxLength={20000} defaultValue={lessons} placeholder={"Choosing a suitable site | Assess slope, drainage, shade and access to water. | https://media.example.org/site.mp4 | https://media.example.org/site.mp3 | Transcript text.\nPreparing the soil | Observe soil structure and add locally appropriate organic matter. | | |"} /><small>Format: title | lesson text | optional video URL | optional audio URL | optional transcript. Hosted media URLs are used; lines support 1–50 lessons.</small></label>
          <label className="checkbox-field field-full"><input type="checkbox" name="published" defaultChecked={course?.published ?? false} /><span><strong>Publish this course</strong><small>Published content is visible in the public course catalogue.</small></span></label>
        </div>
        <div className="form-actions"><button className="button" type="submit">{course ? "Save course" : "Create course"}</button></div>
      </form>
    </div>
  );
}
