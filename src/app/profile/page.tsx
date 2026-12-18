import type { Metadata } from "next";
import { updateProfile } from "@/app/actions/profile";
import { Notice } from "@/components/notice";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My profile" };

type ProfilePageProps = { searchParams: Promise<{ error?: string; saved?: string }> };

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const [user, query] = await Promise.all([requireUser(), searchParams]);
  return (
    <div className="page-content narrow-content">
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Account settings</span><h1>My profile</h1><p>Keep your learning preferences and location up to date.</p></div></div>
      {query.saved && <Notice>Your profile has been updated.</Notice>}
      {query.error && <Notice tone="error">Please review the profile fields and try again.</Notice>}
      <form className="panel editor-form" action={updateProfile}>
        <div className="form-grid">
          <label className="field"><span>Full name</span><input className="input" name="name" defaultValue={user.name} required minLength={2} maxLength={100} /></label>
          <label className="field"><span>Email</span><input className="input" value={user.email} disabled /></label>
          <label className="field"><span>Location</span><input className="input" name="location" defaultValue={user.location ?? ""} maxLength={160} /></label>
          <label className="field"><span>Preferred language</span><select className="input" name="preferredLanguage" defaultValue={user.preferredLanguage}>{["English", "Luganda", "Runyakitara", "Lumasaba", "Lugbara", "Swahili"].map((language) => <option key={language}>{language}</option>)}</select></label>
          <label className="field field-full"><span>Learning interests <small>(comma separated)</small></span><input className="input" name="interests" defaultValue={user.interests.join(", ")} maxLength={500} placeholder="Coffee, soil health, agribusiness" /></label>
          <label className="field field-full"><span>Profile image URL <small>(optional)</small></span><input className="input" name="avatarUrl" type="url" defaultValue={user.avatarUrl ?? ""} maxLength={1000} placeholder="https://" /></label>
          <div className="field-full"><button className="button" type="submit">Save profile</button></div>
        </div>
      </form>
    </div>
  );
}
