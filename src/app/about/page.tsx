import type { Metadata } from "next";

export const metadata: Metadata = { title: "About the academy" };

export default function AboutPage() {
  return (
    <div className="page-content">
      <section className="about-hero">
        <span className="eyebrow">About the academy</span>
        <h1>Knowledge that grows with you.</h1>
        <p>We connect farmers, agricultural professionals and organisations with practical learning and trusted expertise.</p>
      </section>
      <section className="section">
        <div className="section-heading"><div><span className="eyebrow eyebrow-green">Our approach</span><h2>Practical learning, built around farmers</h2><p>A technology-enabled agricultural learning institution with field training at its heart.</p></div></div>
        <div className="feature-grid">
          <article className="feature-card"><h3>Accessible learning</h3><p>Resources designed for different experience levels, languages and connectivity conditions.</p></article>
          <article className="feature-card"><h3>Practical expertise</h3><p>Qualified instructors, real-world examples and field-based learning opportunities.</p></article>
          <article className="feature-card"><h3>Institutional partnerships</h3><p>Tailored learning programmes for farmer organisations, cooperatives and development partners.</p></article>
        </div>
      </section>
      <section className="language-panel">
        <div><span className="eyebrow eyebrow-green">Our language commitment</span><h2>Learn in the language you understand</h2><p>The academy is designed to support courses in English, Luganda, Runyakitara, Lumasaba, Lugbara and Swahili. Translations and recordings should be reviewed by native speakers and qualified agricultural specialists before publication.</p></div>
        <div className="language-tags"><span>English</span><span>Luganda</span><span>Runyakitara</span><span>Lumasaba</span><span>Lugbara</span><span>Swahili</span></div>
      </section>
    </div>
  );
}
