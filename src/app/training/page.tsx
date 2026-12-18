import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { submitTrainingRequest } from "@/app/actions/training";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Book a training session" };

type TrainingPageProps = {
  searchParams: Promise<{ submitted?: string; error?: string; instructor?: string }>;
};

export default async function TrainingPage({ searchParams }: TrainingPageProps) {
  const [query, instructors] = await Promise.all([
    searchParams,
    db.user.findMany({
      where: { role: Role.INSTRUCTOR, active: true, trainerApplication: { status: "APPROVED" } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, trainerApplication: { select: { expertise: true, languages: true } } },
    }),
  ]);
  return (
    <div className="page-content">
      <div className="page-heading">
        <div><span className="eyebrow eyebrow-green">Learn with an expert</span><h1>Book a training session</h1><p>Request personalised support or arrange training for your group.</p></div>
      </div>
      {query.submitted && <Notice>Your training request has been received. The academy team will review it and contact you to discuss availability and a quotation.</Notice>}
      {query.error === "slot" && <Notice tone="error">The selected instructor has no matching published availability for that day and time. Choose another slot or leave the instructor unselected.</Notice>}
      {query.error === "instructor" && <Notice tone="error">That instructor is not currently available for booking.</Notice>}
      {query.error && query.error !== "slot" && query.error !== "instructor" && <Notice tone="error">Please review the form, including your contact details, location and preferred date, then submit it again.</Notice>}
      <div className="two-column">
        <section className="panel">
          <h2>Tell us what you need</h2>
          <p className="muted">A training request is not a confirmed booking. Our team will follow up with the next steps.</p>
          <form action={submitTrainingRequest} className="form-grid">
            <label className="field"><span>Your name</span><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>
            <label className="field"><span>Email address</span><input className="input" name="email" type="email" autoComplete="email" required maxLength={254} /></label>
            <label className="field"><span>Phone number <small>(optional)</small></span><input className="input" name="phone" type="tel" autoComplete="tel" maxLength={40} /></label>
            <label className="field"><span>Training type</span><select className="input" name="trainingType" defaultValue="ONE_ON_ONE" required><option value="ONE_ON_ONE">One-on-one session</option><option value="GROUP">Group training</option></select></label>
            <label className="field"><span>Topic / subject</span><select className="input" name="topic" defaultValue="" required><option value="" disabled>Select a topic</option><option>Coffee farming</option><option>Soil health</option><option>Crop management</option><option>Livestock production</option><option>Agribusiness</option><option>Other</option></select></label>
            <label className="field"><span>Number of participants <small>(groups)</small></span><input className="input" name="participants" type="number" min={2} max={10000} placeholder="e.g. 25" /></label>
            <label className="field"><span>Preferred instructor <small>(optional)</small></span><select className="input" name="preferredInstructorId" defaultValue={query.instructor ?? ""}><option value="">Let the academy match an expert</option>{instructors.map((instructor) => <option key={instructor.id} value={instructor.id}>{instructor.name} · {instructor.trainerApplication?.expertise.slice(0, 60)}</option>)}</select></label>
            <label className="field"><span>Session duration</span><select className="input" name="durationMinutes" defaultValue="60"><option value="30">30 minutes</option><option value="60">1 hour</option><option value="90">1.5 hours</option><option value="120">2 hours</option><option value="240">Half day</option></select></label>
            <label className="field"><span>Preferred language</span><select className="input" name="preferredLanguage" defaultValue="English" required><option>English</option><option>Luganda</option><option>Runyakitara</option><option>Lumasaba</option><option>Lugbara</option><option>Swahili</option></select></label>
            <label className="field"><span>Delivery mode</span><select className="input" name="deliveryMode" defaultValue="ONLINE" required><option value="ONLINE">Online</option><option value="ONSITE">Physical / on-site</option><option value="HYBRID">Hybrid</option></select></label>
            <label className="field"><span>Physical training location <small>(for on-site/hybrid)</small></span><input className="input" name="location" maxLength={250} placeholder="District, village or venue" /></label>
            <label className="field"><span>Preferred date</span><input className="input" name="preferredDate" type="date" min={new Date().toISOString().slice(0, 10)} required /></label>
            <label className="field"><span>Preferred time slot</span><select className="input" name="preferredTime" defaultValue="FLEXIBLE" required><option value="09:00">09:00</option><option value="11:00">11:00</option><option value="14:00">14:00</option><option value="FLEXIBLE">Flexible</option></select></label>
            <label className="field field-full"><span>Tell us what you need</span><textarea className="input" name="notes" rows={4} maxLength={3000} placeholder="Share your learning goals, location for physical training, or any other requirements." /></label>
            <div className="field-full">
              <p className="notice">The academy team will review your requirements and share availability and a quotation before confirming a session.</p>
              <button className="button" type="submit">Submit training request →</button>
            </div>
          </form>
        </section>
        <aside className="panel how-panel">
          <h2>How it works</h2>
          <ol className="steps-list">
            <li><span>1</span><div><strong>Tell us what you need</strong><p>Choose your topic, language and delivery mode.</p></div></li>
            <li><span>2</span><div><strong>We match an instructor</strong><p>Based on expertise, location and availability.</p></div></li>
            <li><span>3</span><div><strong>Review your quotation</strong><p>Confirm the schedule and training costs.</p></div></li>
            <li><span>4</span><div><strong>Attend and learn</strong><p>Receive learning materials and feedback.</p></div></li>
          </ol>
          <h3>Training formats</h3>
          <ul className="check-list"><li>Individual expert consultations</li><li>Cooperative and farmer-group sessions</li><li>NGO and institutional programmes</li><li>On-farm demonstrations and field days</li></ul>
        </aside>
      </div>
    </div>
  );
}
