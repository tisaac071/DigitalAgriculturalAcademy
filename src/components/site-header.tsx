import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { signOut } from "@/app/actions/auth";
import { LanguageSwitcher } from "@/components/language-switcher";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="topbar">
      <Link className="brand" href="/" aria-label="Digital Agricultural Academy home">
        <span className="brand-mark" aria-hidden="true">🌱</span>
        <span>
          Digital Agricultural
          <small>LEARN · PRACTISE · GROW</small>
        </span>
      </Link>
      <nav className="nav" aria-label="Main navigation">
        <Link href="/">Home</Link>
        <Link href="/courses">Courses</Link>
        <Link href="/shop">Farm shop</Link>
        <Link href="/instructors">Instructors</Link>
        <Link href="/training">Training</Link>
        {user && <Link href="/live-classes">Live classes</Link>}
        {user?.role !== "INSTRUCTOR" && user?.role !== "ORGANIZATION" && user?.role !== "ADMIN" && (
          <Link href="/trainers/apply">Teach with us</Link>
        )}
        <Link href="/about">About</Link>
      </nav>
      <div className="header-actions">
        <LanguageSwitcher preferredLanguage={user?.preferredLanguage} />
        {user ? (
          <>
            <Link className="text-button" href="/profile">Profile</Link>
            <Link className="button button-outline button-small" href="/dashboard">
              My dashboard
            </Link>
            <form action={signOut}>
              <button className="text-button" type="submit">Sign out</button>
            </form>
          </>
        ) : (
          <>
            <Link className="text-button" href="/login">Sign in</Link>
            <Link className="button button-small" href="/register">Join the academy</Link>
          </>
        )}
      </div>
    </header>
  );
}
