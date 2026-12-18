import type { Metadata } from "next";
import Link from "next/link";
import { logIn } from "@/app/actions/auth";
import { Notice } from "@/components/notice";

export const metadata: Metadata = { title: "Sign in" };

type LoginPageProps = { searchParams: Promise<{ error?: string }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;
  return (
    <div className="auth-page">
      <section className="auth-card">
        <span className="eyebrow eyebrow-green">Welcome back</span>
        <h1>Sign in to your academy</h1>
        <p className="muted">Continue your courses and manage your learning.</p>
        {error && <Notice tone="error">We couldn’t sign you in with those details. Check your email and password and try again.</Notice>}
        <form action={logIn} className="stack-form">
          <label className="field"><span>Email address</span><input className="input" type="email" name="email" autoComplete="email" required maxLength={254} /></label>
          <label className="field"><span>Password</span><input className="input" type="password" name="password" autoComplete="current-password" required maxLength={128} /></label>
          <button className="button button-full" type="submit">Sign in</button>
        </form>
        <p className="auth-switch">New to the academy? <Link href="/register">Create an account</Link></p>
      </section>
    </div>
  );
}
