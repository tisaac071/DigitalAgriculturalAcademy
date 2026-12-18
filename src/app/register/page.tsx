import type { Metadata } from "next";
import Link from "next/link";
import { register } from "@/app/actions/auth";
import { Notice } from "@/components/notice";

export const metadata: Metadata = { title: "Create an account" };

type RegisterPageProps = { searchParams: Promise<{ error?: string }> };

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const { error } = await searchParams;
  return (
    <div className="auth-page">
      <section className="auth-card">
        <span className="eyebrow eyebrow-green">Join the academy</span>
        <h1>Create your learner account</h1>
        <p className="muted">Save your course progress and training requests in one place.</p>
        {error === "exists" && <Notice tone="error">An account with that email already exists. Sign in instead.</Notice>}
        {error === "invalid" && <Notice tone="error">Check your details. Use a valid email address and a password of at least 12 characters.</Notice>}
        <form action={register} className="stack-form">
          <label className="field"><span>Full name</span><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>
          <label className="field"><span>Email address</span><input className="input" type="email" name="email" autoComplete="email" required maxLength={254} /></label>
          <label className="field"><span>Password <small>(at least 12 characters)</small></span><input className="input" type="password" name="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
          <button className="button button-full" type="submit">Create learner account</button>
        </form>
        <p className="auth-switch">Already registered? <Link href="/login">Sign in</Link></p>
        <p className="auth-switch">Want to teach? Create your account first, then submit your experience for instructor review.</p>
      </section>
    </div>
  );
}
