import type { Metadata } from "next";
import { setPlatformSetting } from "@/app/actions/content";
import { Notice } from "@/components/notice";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Platform settings" };
type SettingsPageProps = { searchParams: Promise<{ error?: string; saved?: string }> };
const settings = [
  { key: "ACADEMY_NAME", title: "Academy name", description: "Name shown in platform communications." },
  { key: "SUPPORT_EMAIL", title: "Support email", description: "Public contact address for learner support." },
  { key: "PAYMENT_INSTRUCTIONS", title: "Manual payment instructions", description: "Instructions shown to staff when following up on pending payment requests." },
  { key: "CERTIFICATE_SIGNER", title: "Certificate partner note", description: "Informational partner label. Certificates are issued by The Coffee Yard Company Limited." },
] as const;

export default async function AdminSettingsPage({ searchParams }: SettingsPageProps) {
  const [query, savedSettings] = await Promise.all([
    searchParams,
    db.platformSetting.findMany({ where: { key: { in: settings.map((item) => item.key) } } }),
  ]);
  const values = new Map(savedSettings.map((setting) => [setting.key, setting.value]));
  return (
    <div>
      <div className="page-heading"><div><span className="eyebrow eyebrow-green">Platform operations</span><h1>Platform settings</h1><p>Manage public contact details and internal operational instructions.</p></div></div>
      {query.saved && <Notice>Setting saved.</Notice>}
      {query.error && <Notice tone="error">The setting could not be saved.</Notice>}
      <div className="settings-list">{settings.map((setting) => <form className="panel editor-form" action={setPlatformSetting} key={setting.key}>
        <input type="hidden" name="key" value={setting.key} />
        <h2>{setting.title}</h2><p className="muted">{setting.description}</p>
        <label className="field"><span>{setting.title}</span>{setting.key === "PAYMENT_INSTRUCTIONS" ? <textarea className="input" name="value" rows={4} maxLength={2000} defaultValue={values.get(setting.key) ?? ""} /> : <input className="input" name="value" maxLength={2000} defaultValue={values.get(setting.key) ?? ""} />}</label>
        <button className="button button-outline button-small" type="submit">Save setting</button>
      </form>)}</div>
    </div>
  );
}
