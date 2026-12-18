import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <Link className="brand footer-brand" href="/">
            <span className="brand-mark" aria-hidden="true">🌱</span>
            <span>Digital Agricultural Academy<small>LEARN · PRACTISE · GROW</small></span>
          </Link>
          <p>Practical agricultural knowledge for farmers, professionals and organisations across Africa.</p>
        </div>
        <div>
          <strong>Explore</strong>
          <Link href="/courses">Courses</Link>
          <Link href="/shop">Farm shop</Link>
          <Link href="/resources">Farm resources</Link>
          <Link href="/certificates">My certificates</Link>
          <Link href="/training">Book training</Link>
          <Link href="/trainers/apply">Become a trainer</Link>
          <Link href="/about">About the academy</Link>
        </div>
        <div>
          <strong>Learn in your language</strong>
          <span>English · Luganda · Runyakitara · Swahili</span>
          <span>Lumasaba · Lugbara</span>
        </div>
      </div>
      <div className="copyright">© {new Date().getFullYear()} Digital Agricultural Academy</div>
    </footer>
  );
}
