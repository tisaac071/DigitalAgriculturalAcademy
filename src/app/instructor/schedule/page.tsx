import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { addInstructorAvailability, removeInstructorAvailability } from "@/app/actions/availability";
import { Notice } from "@/components/notice";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Instructor availability" };
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
type SchedulePageProps = { searchParams: Promise<{ deleted?: string; error?: string; saved?: string }> };

export default async function InstructorSchedulePage({ searchParams }: SchedulePageProps) {
  const [instructor, query] = await Promise.all([requireRole(Role.INSTRUCTOR), searchParams]);
  const slots = await db.instructorAvailability.findMany({
    where: { instructorId: instructor.id, active: true },
    orderBy: [{ weekday: "asc" }, { startTime: "asc" }],
  });
  return (
    <div className="page-content narrow-content">
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Instructor workspace</span><h1>Weekly availability</h1><p>Set the slots learners can request for expert training.</p></div></div>
      {query.saved && <Notice>Availability added.</Notice>}
      {query.deleted && <Notice>Availability removed.</Notice>}
      {query.error === "location" && <Notice tone="error">Add a location for on-site or hybrid sessions.</Notice>}
      {query.error === "invalid" && <Notice tone="error">Choose valid start and end times. The end time must be after the start time.</Notice>}
      <form className="panel editor-form" action={addInstructorAvailability}>
        <h2>Add a recurring slot</h2>
        <div className="form-grid">
          <label className="field"><span>Day</span><select className="input" name="weekday">{weekdays.map((day, index) => <option value={index} key={day}>{day}</option>)}</select></label>
          <label className="field"><span>Delivery</span><select className="input" name="deliveryMode"><option value="ONLINE">Online</option><option value="ONSITE">On-site</option><option value="HYBRID">Hybrid</option></select></label>
          <label className="field"><span>Start time</span><input className="input" type="time" name="startTime" required /></label>
          <label className="field"><span>End time</span><input className="input" type="time" name="endTime" required /></label>
          <label className="field field-full"><span>Location <small>(required for on-site/hybrid)</small></span><input className="input" name="location" maxLength={160} /></label>
          <div className="field-full"><button className="button" type="submit">Add availability</button></div>
        </div>
      </form>
      <section className="section">
        <div className="section-heading"><div><h2>Published slots</h2></div></div>
        {slots.length ? <div className="availability-list">{slots.map((slot) => <div className="panel availability-row" key={slot.id}><div><strong>{weekdays[slot.weekday]} · {slot.startTime}–{slot.endTime}</strong><span>{slot.deliveryMode.toLowerCase()} {slot.location ? `· ${slot.location}` : ""}</span></div><form action={removeInstructorAvailability}><input type="hidden" name="availabilityId" value={slot.id} /><button className="text-button" type="submit">Remove</button></form></div>)}</div> : <div className="empty-panel">You have not published any training availability yet.</div>}
      </section>
    </div>
  );
}
